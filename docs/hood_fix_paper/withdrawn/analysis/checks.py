# Independent Python checks for the hood-fix paper (do not use the app's JS code).
# Run: python docs/hood_fix_paper/analysis/checks.py
import json, math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
res = {}

# ---------- 1. independent RK4 integrator vs the app trace (new hood, 12 in, sweet rpm) ----------
tr = json.load(open(os.path.join(OUT, 'traj.json')))
shot = tr['new12']['sweetShot']
trace = shot['trace']                 # [t, y_in, z_in], 0..14 = launcher arc, 14 = release point
rpm = shot['rpm']
T, y0_in, z0_in = trace[14][0], trace[14][1], trace[14][2]
IN = 0.0254
fwDia = 2.60; grip = 0.60; spin_ratio = -0.67; ballDia = 2.8; mass = 0.070
Cd = 0.50; ClK = 1.0; ClMax = 0.33; rho = 1.225; g = 9.80665
Rfw = fwDia / 2 * IN
v0 = grip * (2 * math.pi / 60) * rpm * Rfw
rB = ballDia / 2 * IN
spin = spin_ratio * v0 / rB
th = math.radians(56.3)
y, z = y0_in * IN, z0_in * IN
vy, vz = v0 * math.cos(th), v0 * math.sin(th)
q = 0.5 * rho * math.pi * rB * rB / mass


def acc(vy, vz):
    v = math.hypot(vy, vz)
    cl = max(-ClMax, min(ClMax, ClK * rB * spin / max(v, 1e-9)))
    fd = q * Cd * v
    fm = q * cl * v
    return -fd * vy - fm * vz, -fd * vz + fm * vy - g


# analytic mouth geometry (manual values, independent of the app)
pivotY, pivotZ = 72.0, 43.95
gap, depth = 18.84, 12.04
rOuter = gap / 2 + depth
sinA = (53.5 - pivotZ) / rOuter
cosA = math.sqrt(1 - sinA * sinA)
u0 = (-cosA, sinA)                    # mouth normal
flat = (pivotY + rOuter * u0[0], pivotZ + rOuter * u0[1])
A_m = (flat[0] * IN, flat[1] * IN)
n = (u0[0], u0[1])
R = ballDia / 2 * IN

dt = 0.001
cross_t = shot['cross']['t']
# when the ball is fully inside the mouth: centre has passed 2R along the normal
def d_of(yy, zz):
    return (yy - A_m[0]) * n[0] + (zz - A_m[1]) * n[1]


def step(yy, zz, vyy, vzz, h):
    ay1, az1 = acc(vyy, vzz)
    ay2, az2 = acc(vyy + 0.5 * h * ay1, vzz + 0.5 * h * az1)
    ay3, az3 = acc(vyy + 0.5 * h * ay2, vzz + 0.5 * h * az2)
    ay4, az4 = acc(vyy + h * ay3, vzz + h * az3)
    yy2 = yy + h / 6 * (vyy + 2 * (vyy + 0.5 * h * ay1) + 2 * (vyy + 0.5 * h * ay2) + (vyy + h * ay3))
    zz2 = zz + h / 6 * (vzz + 2 * (vzz + 0.5 * h * az1) + 2 * (vzz + 0.5 * h * az2) + (vzz + h * az3))
    vyy2 = vyy + h / 6 * (ay1 + 2 * ay2 + 2 * ay3 + ay4)
    vzz2 = vzz + h / 6 * (az1 + 2 * az2 + 2 * az3 + az4)
    return yy2, zz2, vyy2, vzz2


inside_t = None
maxerr = 0.0
npts = 0
yy, zz, vyy, vzz = y0_in * IN, z0_in * IN, vy, vz
t = T
while t - T < 0.3:
    yy, zz, vyy, vzz = step(yy, zz, vyy, vzz, dt)
    t += dt
    if inside_t is None and d_of(yy, zz) <= -R:
        inside_t = t
        break
# compare with the app trace points that are pure flight (from release to the moment the ball is fully through)
for qpt in trace[15:]:
    tt, yapp, zapp = qpt
    if tt > (inside_t if inside_t else 1e9) + 1e-9:
        break
    y2, z2, vy2, vz2 = y0_in * IN, z0_in * IN, vy, vz
    tt2 = T
    while tt2 < tt - 1e-12:
        h = min(dt, tt - tt2)
        y2, z2, vy2, vz2 = step(y2, z2, vy2, vz2, h)
        tt2 += h
    err = math.hypot(y2 / IN - yapp, z2 / IN - zapp)
    maxerr = max(maxerr, err)
    npts += 1
res['independent_rk4'] = {'rpm': rpm, 'n_points': npts, 'max_err_in': maxerr, 'max_err_mm': maxerr * 25.4,
                          'cross_t_app': cross_t, 'cross_t_indep': inside_t,
                          'v0_m_s': v0, 'spin_rad_s': spin}
print('RK4 agreement: points', npts, 'max err mm', round(maxerr * 25.4, 4), 'inside_t app/indep', cross_t, inside_t)

# ---------- 2. geometric lower bound for the upper opening (state 0), manual numbers only ----------
t0 = (sinA, cosA)
target0 = (flat[0] + (ballDia / 2) * t0[0], flat[1] + (ballDia / 2) * t0[1])      # ball centre R above the flat edge
res['bound_state0'] = {}
for name, rf, zf in (('old', 3.904826578804936, 10.887187851323237), ('new', 4.267029578396941, 11.315797220937323)):
    yrel = 7.39 + rf
    ang = math.degrees(math.atan2(target0[1] - zf, target0[0] - yrel))
    res['bound_state0'][name] = {'release_y': yrel, 'release_z': zf, 'target': target0, 'los_deg': ang}
print('state 0 line-of-sight bound:', json.dumps(res['bound_state0']))

# ---------- 3. vacuum closed form (pure ballistic, no drag) for the record ----------
# minimum speed to pass the target point with a given angle: solve via the trajectory equation
yrel = 7.39 + 4.267029578396941; zrel = 11.315797220937323
dy = target0[0] - yrel; dz = target0[1] - zrel
res['vacuum_check'] = {}
for a in (43.3, 46.0, 50.0, 56.3):
    th2 = math.radians(a)
    # z = y tan a - g y^2 / (2 v^2 cos^2 a) -> v^2 = g y^2 / (2 cos^2 a (y tan a - dz))
    dym, dzm = dy * IN, dz * IN                      # metres
    denom = 2 * math.cos(th2) ** 2 * (dym * math.tan(th2) - dzm)
    v_ms = (g * dym * dym / denom) ** 0.5 if denom > 0 else None
    res['vacuum_check'][a] = {'v_in_s': round(v_ms / IN, 1), 'v_m_s': round(v_ms, 3)} if v_ms is not None else None
print('vacuum speed needed to hit the lowest passable point:', json.dumps(res['vacuum_check']))

json.dump(res, open(os.path.join(OUT, 'checks_py.json'), 'w'), indent=1)
print('done')
