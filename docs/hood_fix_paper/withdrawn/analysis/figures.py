# Hood-fix paper figures (PIL). Run: python docs/hood_fix_paper/analysis/figures.py [n ...]
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figlib import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
FIG = os.path.join(os.path.dirname(HERE), 'figures')
os.makedirs(FIG, exist_ok=True)


def load(name):
    return json.load(open(os.path.join(OUT, name), encoding='utf-8'))


geom = load('geom.json')
oldscan = load('oldscan.json')
maprows = load('map.json')
fine = load('finemap_summary.json')
robust = load('robust.json')
mlm = load('ml_metrics.json')
traj = load('traj.json')
range_ = load('range.json')

SHX, SHZ = geom['shaft']['F'], geom['shaft']['z']
RC = geom['ballCentreRadius']
RRAIL, RHOOD, RDRUM = geom['railR'], geom['hoodR'], geom['drumR']
RB = 1.4
OLD_A, NEW_A = geom['oldLipDeg'], geom['newLipDeg']
OLD_L, NEW_L = geom['oldLaunchAngle'], geom['newLaunchAngle']

PIV_Y, PIV_Z = 72.0, 43.95
GAP, DEPTH, OPEN_H, OPEN_W, SHOULDER = 18.84, 12.04, 14.0, 20.0, 7.61
ROUT = GAP / 2 + DEPTH
RIN = GAP / 2
SINA = (53.5 - PIV_Z) / ROUT
COSA = math.sqrt(1 - SINA * SINA)
U0 = (-COSA, SINA)
T0 = (SINA, COSA)
ROOF_SIN = (OPEN_W / 2) / math.hypot(OPEN_W / 2, OPEN_H - SHOULDER)
SMAX = OPEN_H - RB / ROOF_SIN


def body(s, t, sign=1):
    return (PIV_Y + sign * s * U0[0] + t * T0[0], PIV_Z + sign * s * U0[1] + t * T0[1])


def polar(cx, cy, r, deg):
    return (cx + r * math.cos(math.radians(deg)), cy + r * math.sin(math.radians(deg)))


def grid(ax, fig, step=1):
    k = math.ceil(ax.wx0 / step) * step
    while k <= ax.wx1 + 1e-9:
        a = ax.P(k, ax.wy0); b = ax.P(k, ax.wy1)
        fig.line(a[0], a[1], b[0], b[1], GRID, 1)
        k += step
    k = math.ceil(ax.wy0 / step) * step
    while k <= ax.wy1 + 1e-9:
        a = ax.P(ax.wx0, k); b = ax.P(ax.wx1, k)
        fig.line(a[0], a[1], b[0], b[1], GRID, 1)
        k += step


def xticks(fig, ax, vals, y, fmt='{:g}', size=12, col=MUTED):
    for x in vals:
        fig.text(ax.X(x), y, fmt.format(x), size, 'r', col, anchor='ma')


def yticks(fig, ax, vals, x, fmt='{:g}', size=12, col=MUTED):
    for y in vals:
        fig.text(x, ax.Y(y), fmt.format(y), size, 'r', col, anchor='rm')


def warc(fig, ax, cx, cy, r, a0, a1, col, w=2, dash=None, n=80, alpha=255):
    pts = [ax.P(*polar(cx, cy, r, a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    if dash:
        fig.dashed_poly(pts, col, w, dash, alpha)
    else:
        fig.poly(pts, outline=col, w=w, alpha=alpha)


def wband(fig, ax, cx, cy, r0, r1, a0, a1, fill, alpha=255, outline=None, n=60, w=1.2):
    pts = [polar(cx, cy, r1, a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    pts += [polar(cx, cy, r0, a1 + (a0 - a1) * i / n) for i in range(n + 1)]
    fig.poly([ax.P(*q) for q in pts], fill=fill, alpha=alpha, outline=outline, w=w)


def note_box(fig, x, y, w, h, alpha=238, fill=WHITE):
    fig.rect(x, y, x + w, y + h, fill=fill, outline=GRID, r=7, alpha=alpha)


# =====================================================================
# Figure 1 — launcher geometry
# =====================================================================
def fig1():
    f = Fig(1600, 800)
    f.text(24, 18, 'Figure 1. The hood fix in the launcher: the ball-guide rail end is the launch lip', 20, 'b')
    f.text(24, 46, 'Side view (x = 0), robot frame F forward, z up, inches. All turning is about the flywheel shaft axis (F 2.205, z 12.691 in).', 13, 'r', MUTED)

    # ---------- (a) ----------
    bx0, by0, bx1, by1 = 20, 76, 790, 790
    f.rect(bx0, by0, bx1, by1, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(bx0 + 16, by0 + 12, '(a) Launcher close-up', 16, 'b')
    ax = Ax(bx0 + 44, by0 + 50, bx1 - 10, 676, 0.35, 6.25, 8.25, 15.5)
    grid(ax, f, 1.0)
    xticks(f, ax, range(1, 7), 676 + 6)
    yticks(f, ax, range(9, 16), ax.X(0.35) - 8)
    f.text((ax.X(0.35) + ax.X(6.25)) / 2, 720, 'F — forward from robot centre (in)', 12, 'r', MUTED, anchor='mm')
    f.text(ax.X(0.35) - 26, (ax.Y(8.25) + ax.Y(15.5)) / 2, 'z (in)', 12, 'r', MUTED, anchor='mm')

    c = ax.P(SHX, SHZ)
    f.circle(c[0], c[1], RDRUM * ax.s, fill=(226, 232, 240), outline=(100, 116, 139), w=2)
    f.circle(c[0], c[1], 3.2, fill=INK)
    f.text(c[0] - RDRUM * ax.s * 0.05, c[1] - RDRUM * ax.s * 0.40, 'drum', 11.5, 'b', (51, 65, 85), anchor='mm')
    f.text(c[0] - RDRUM * ax.s * 0.05, c[1] - RDRUM * ax.s * 0.40 + 14, 'r 1.30 in', 10.5, 'r', (51, 65, 85), anchor='mm')
    f.line(c[0] + 7, c[1] - 6, c[0] + 96, c[1] - 62, MUTED, 1, dash=(4, 3))
    f.text(c[0] + 102, c[1] - 70, 'flywheel shaft', 11.5, 'b', MUTED)
    f.text(c[0] + 102, c[1] - 55, 'F 2.205, z 12.691 in', 11, 'r', MUTED)

    # hood cover arc (drawn slightly outside the rail so both arcs read clearly)
    warc(f, ax, SHX, SHZ, RRAIL + 0.12, -90, NEW_A, AMBER, 9, n=50)
    pm = ax.P(*polar(SHX, SHZ, RRAIL + 0.12, -63))
    f.line(pm[0], pm[1], pm[0] - 34, pm[1] - 30, AMBER, 1.2)
    f.text(pm[0] - 38, pm[1] - 36, 'hood arc (r 3.736 in)', 11.5, 'b', AMBER, anchor='rm')
    f.text(pm[0] - 38, pm[1] - 22, 'turns +13° with the hood', 10.5, 'r', AMBER, anchor='rm')

    # ball-centre orbit
    warc(f, ax, SHX, SHZ, RC, -90, NEW_A, (100, 116, 139), 1.4, n=60)
    for (th, col, alpha) in ((-90, AMBER, 95), (OLD_A, RED, 60), (NEW_A, GREEN, 130)):
        p = ax.P(*polar(SHX, SHZ, RC, th))
        f.circle(p[0], p[1], RB * ax.s, fill=(254, 240, 138), outline=col, w=2.2 if th == -90 else 2.6, alpha=alpha)
    # rails
    warc(f, ax, SHX, SHZ, RRAIL, -90, -60, BLUE, 8, n=30)
    warc(f, ax, SHX, SHZ, RRAIL, -60, NEW_A, GREEN, 8, n=30)
    warc(f, ax, SHX, SHZ, RRAIL + 0.055, -60, OLD_A, RED, 3.4, dash=(5, 4), n=20)

    # tangent arrows
    for (th, col, ang, ln) in ((OLD_A, RED, OLD_L, 1.35), (NEW_A, GREEN, NEW_L, 1.6)):
        r = polar(SHX, SHZ, RC, th)
        p0 = ax.P(*r)
        p1 = ax.P(r[0] + ln * math.cos(math.radians(ang)), r[1] + ln * math.sin(math.radians(ang)))
        f.arrow(p0[0], p0[1], p1[0], p1[1], col, 2.6, 11, dash=(6, 4) if col == RED else None)
        ph = ax.P(r[0] + 0.85, r[1])
        f.line(p0[0], p0[1], ph[0], ph[1], col, 1, dash=(2, 3), alpha=170)
    p_old = ax.P(geom['oldRelease']['F'], geom['oldRelease']['z'])
    p_new = ax.P(geom['newRelease']['F'], geom['newRelease']['z'])
    f.text(p_old[0] - 88, p_old[1] + 22, 'old exit 43.3°', 14, 'b', RED, anchor='ra')
    f.text(p_new[0] + 96, p_new[1] - 40, 'new exit 56.3°', 14, 'b', GREEN)
    f.text(p_new[0] + 96, p_new[1] - 24, 'launch = lip + 90°', 11, 'r', GREEN_D)

    # cut callout
    pc = ax.P(*polar(SHX, SHZ, RRAIL, -60))
    f.line(pc[0], pc[1], pc[0] - 30, pc[1] + 38, MUTED, 1.1)
    f.text(pc[0] - 34, pc[1] + 40, 'cut at −60°', 11.5, 'b', MUTED, anchor='ra')
    f.text(ax.X(0.42), ax.Y(8.52), 'entry: ball starts straight below the shaft', 11, 'r', MUTED)

    # legend strip
    lx, ly = bx0 + 14, 732
    items = [(BLUE, 'rail −90° … −60° (same in old and new)', None), (GREEN, 'new rail −60° … −33.7° (swept, added)', None),
             (RED, 'old tip −60° … −46.7° (cut off)', (5, 4)), (AMBER, 'hood cover arc (turns with the hood)', None)]
    for i, (col, txt, dash) in enumerate(items):
        cx = lx + (i % 2) * 380
        cy = ly + (i // 2) * 24
        f.line(cx, cy + 8, cx + 30, cy + 8, col, 5, dash=dash)
        f.text(cx + 38, cy, txt, 11.5, 'r', INK)

    # ---------- (b) ----------
    cx0, cy0, cx1, cy1 = 810, 76, 1580, 790
    f.rect(cx0, cy0, cx1, cy1, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(cx0 + 16, cy0 + 12, '(b) Rail end detail — where the ball leaves', 16, 'b')
    ax2 = Ax(cx0 + 26, cy0 + 52, cx1 - 14, 640, 3.45, 6.15, 8.75, 11.25)
    for yy in (9, 10, 11):
        a = ax2.P(ax2.wx0, yy); b = ax2.P(ax2.wx1, yy)
        f.line(a[0], a[1], b[0], b[1], GRID, 1)
    for xx in (4, 5, 6):
        a = ax2.P(xx, ax2.wy0); b = ax2.P(xx, ax2.wy1)
        f.line(a[0], a[1], b[0], b[1], GRID, 1)
    warc(f, ax2, SHX, SHZ, RRAIL, -90, -60, BLUE, 8, n=40)
    warc(f, ax2, SHX, SHZ, RRAIL, -60, NEW_A, GREEN, 8, n=30)
    warc(f, ax2, SHX, SHZ, RRAIL + 0.045, -60, OLD_A, RED, 3.4, dash=(6, 4), n=20)
    warc(f, ax2, SHX, SHZ, RHOOD, -90, NEW_A, AMBER, 6, n=50)
    for ang, col in ((-60, MUTED), (OLD_A, RED), (NEW_A, GREEN)):
        p0 = ax2.P(*polar(SHX, SHZ, RRAIL - 0.20, ang)); p1 = ax2.P(*polar(SHX, SHZ, RRAIL + 0.24, ang))
        f.line(p0[0], p0[1], p1[0], p1[1], col, 2)
    # labels (pixel positions relative to the panel)
    f.text(1010, 604, 'cut at −60°', 12.5, 'b', MUTED, anchor='ra')
    lc = ax2.P(*polar(SHX, SHZ, RRAIL - 0.02, -60))
    f.line(1014, 600, lc[0], lc[1], MUTED, 1)
    # 13 deg dimension
    rdim = 3.42
    warc(f, ax2, SHX, SHZ, rdim, OLD_A, NEW_A, INK, 2.2, n=20)
    for ang in (OLD_A, NEW_A):
        a0 = ax2.P(*polar(SHX, SHZ, rdim - 0.14, ang)); a1 = ax2.P(*polar(SHX, SHZ, rdim + 0.22, ang))
        f.line(a0[0], a0[1], a1[0], a1[1], INK, 1.8)
    q0 = ax2.P(*polar(SHX, SHZ, rdim, OLD_A)); q1 = ax2.P(*polar(SHX, SHZ, rdim, NEW_A))
    d = math.hypot(q1[0] - q0[0], q1[1] - q0[1]); ux, uy = (q1[0] - q0[0]) / d, (q1[1] - q0[1]) / d
    f.arrow(q0[0] + 9 * ux, q0[1] + 9 * uy, q0[0], q0[1], INK, 1.8, 8)
    f.arrow(q1[0] - 9 * ux, q1[1] - 9 * uy, q1[0], q1[1], INK, 1.8, 8)
    mid = ax2.P(*polar(SHX, SHZ, rdim, (OLD_A + NEW_A) / 2))
    f.text(940, 160, '13° = 21.9 mm along the rail', 13.5, 'b', INK)
    f.text(940, 179, '(21.5 mm along the hood arc)', 11.5, 'r', MUTED)
    f.line(1180, 184, mid[0] - 8, mid[1] - 12, INK, 1.1)
    # old end
    oe = ax2.P(*polar(SHX, SHZ, RRAIL, OLD_A))
    f.text(1146, 436, 'old end −46.7°', 12.5, 'b', RED, anchor='ra')
    f.line(1150, 446, oe[0] + 2, oe[1] - 4, RED, 1.2)
    # new end
    f.text(1340, 262, 'new end −33.7°', 12.5, 'b', GREEN)
    f.line(1336, 276, 1322, 270, GREEN, 1.2)
    # gap (label at top-right, short leader to the gap marker)
    g = ax2.P(*polar(SHX, SHZ, (RRAIL + RHOOD) / 2, -29.2))
    f.line(g[0], g[1] - 12, g[0], g[1] + 12, INK, 3)
    f.text(1372, 128, 'gap rail end ↔ hood lip:', 11.5, 'b', INK)
    f.text(1372, 145, '1.65 mm (0.065 in)', 11.5, 'r', INK)
    f.text(1372, 161, '(same gap as the old hood)', 11, 'r', MUTED)
    f.line(1368, 168, g[0] + 6, g[1] - 10, INK, 1.1)

    # text block
    ty = 656
    f.rect(cx0 + 14, ty - 8, cx1 - 14, cy1 - 10, fill=FAINT, outline=GRID, r=8)
    f.text(cx0 + 26, ty, 'The ball rides the rails and leaves on the tangent at the rail end:', 12.5, 'b', INK)
    f.text(cx0 + 26, ty + 19, 'launch angle = rail-end angle + 90°.   Old rail end −46.7° → 43.3°.', 12.5, 'r', INK)
    f.text(cx0 + 26, ty + 38, 'New rail end −33.7° → 56.3°.   The hood lip turns with the hood, so both', 12.5, 'r', INK)
    f.text(cx0 + 26, ty + 57, 'new rails must end at the new lip.', 12.5, 'r', INK)
    f.badge(cx0 + 26, ty + 78, 'REPRINT: 2 rails', RED, WHITE, 12)
    f.text(cx0 + 178, ty + 86, 'the 4 hood prints stay, only turned +13°', 12, 'b', BLUE_D)
    f.save(os.path.join(FIG, 'fig1_geometry.png'))


# =====================================================================
# Figure 2 — old vs fixed trajectories at 12 in, state 0
# =====================================================================
def draw_hive(f, ax, alpha=255):
    cB = [body(-ROUT, 0), body(-ROUT, OPEN_H), body(-RIN, OPEN_H), body(-RIN, 0)]
    cA = [body(ROUT, 0), body(ROUT, OPEN_H), body(RIN, OPEN_H), body(RIN, 0)]
    f.poly([ax.P(*q) for q in cB], fill=(226, 232, 240), alpha=150, outline=(148, 163, 184), w=1.5)
    f.poly([ax.P(*q) for q in cA], fill=(255, 255, 255), alpha=235, outline=(51, 65, 85), w=2)
    pk = ax.P(PIV_Y, PIV_Z)
    f.circle(pk[0], pk[1], 0.9 * ax.s, fill=(203, 213, 225), outline=(100, 116, 139), w=1.2)
    p0, p1 = ax.P(*body(ROUT, 0)), ax.P(*body(ROUT, OPEN_H))
    w0, w1 = ax.P(*body(ROUT, RB)), ax.P(*body(ROUT, SMAX))
    f.line(w0[0], w0[1], w1[0], w1[1], GREEN, 9, alpha=70)
    f.line(p0[0], p0[1], p1[0], p1[1], GREEN, 4, alpha=255)
    return p0, p1


def fig2():
    f = Fig(1600, 820)
    f.text(24, 18, 'Figure 2. Why the old 43.3° hood cannot score: every trajectory passes under the CELL opening', 20, 'b')
    f.text(24, 46, 'HIVE in stable state 0 (audience-side CELL open), robot centre 12 in from the audience wall, side view. Drag + Magnus + topspin, RK4 1 ms.', 13, 'r', MUTED)
    panels = [('(a) Old hood: launch 43.3°', traj['old12']['shots'], True), ('(b) Fixed hood: launch 56.3°', traj['new12']['shots'], False)]
    for k, (title, shots, is_old) in enumerate(panels):
        bx0 = 20 + k * 790
        bx1 = bx0 + 770
        f.rect(bx0, 76, bx1, 808, fill=WHITE, outline=GRID, w=1.2, r=10)
        f.text(bx0 + 16, 88, title, 16, 'b')
        ax = Ax(bx0 + 52, 118, bx1 - 12, 716, 0, 82, 0, 74)
        grid(ax, f, 10)
        xticks(f, ax, range(0, 81, 10), 716 + 6)
        yticks(f, ax, range(0, 71, 10), ax.X(0) - 8)
        f.text((ax.X(0) + ax.X(82)) / 2, 760, 'y — distance from the audience wall (in)', 12, 'r', MUTED, anchor='mm')
        f.text(ax.X(0) - 34, (ax.Y(0) + ax.Y(74)) / 2, 'z (in)', 12, 'r', MUTED, anchor='mm')
        a, b = ax.P(0, 0), ax.P(82, 0)
        f.line(a[0], a[1], b[0], b[1], (55, 65, 81), 2.5)
        p0, p1 = draw_hive(f, ax)
        f.text(ax.P(72, 30)[0], ax.P(72, 30)[1] + 6, 'HIVE', 10.5, 'b', MUTED, anchor='ma')
        f.text(p0[0] - 12, p1[1] - 32, 'open CELL', 11, 'b', GREEN, anchor='ra')
        f.text(p0[0] - 12, p1[1] - 18, 'mouth', 11, 'b', GREEN, anchor='ra')
        ry0, ry1 = 12 - 6.06, 12 + 8.06
        p = [ax.P(ry0, 0), ax.P(ry1, 0), ax.P(ry1, 14.11), ax.P(ry0, 14.11)]
        f.poly(p, fill=(226, 232, 240), alpha=150, outline=(100, 116, 139), w=1.5)
        if is_old:
            for s in shots:
                pts = [ax.P(q[1], q[2]) for q in s['trace'] if q[1] <= 81.2 and 0 <= q[2] <= 73.2]
                if len(pts) < 2:
                    continue
                col = RED if s['rpm'] == 6000 else (148, 163, 184)
                f.poly(pts, outline=col, w=3.0 if s['rpm'] == 6000 else 1.1, alpha=255 if s['rpm'] == 6000 else 140)
            pr = ax.P(12 + geom['oldRelease']['F'], geom['oldRelease']['z'])
            f.circle(pr[0], pr[1], 4.5, fill=RED)
        else:
            for s in shots:
                pts = [ax.P(q[1], q[2]) for q in s['trace'] if q[1] <= 81.2 and 0 <= q[2] <= 73.2]
                if len(pts) < 2:
                    continue
                if s['zone'] == 'score':
                    f.poly(pts, outline=GREEN, w=1.5, alpha=200)
                else:
                    f.poly(pts, outline=(220, 38, 38), w=1.3, alpha=140)
            sweet = traj['new12']['sweetShot']
            pts = [ax.P(q[1], q[2]) for q in sweet['trace'] if q[1] <= 81.2 and 0 <= q[2] <= 73.2]
            f.poly(pts, outline=GREEN_D, w=3.2)
            pr = ax.P(12 + geom['newRelease']['F'], geom['newRelease']['z'])
            f.circle(pr[0], pr[1], 4.5, fill=GREEN)
        f.text(ax.P(12, 3.2)[0], ax.P(0, 3.2)[1], 'robot', 12, 'b', (71, 85, 105), anchor='mm')
        f.text(ax.P(12, 3.2)[0], ax.P(0, 3.2)[1] + 15, 'at 12 in', 10.5, 'r', (71, 85, 105), anchor='mm')
        nbx, nby = bx0 + 84, 128
        if is_old:
            txt = '1,000 … 6,000 rpm in 100 rpm steps:\nno shot reaches the opening. Red = top\nspeed (6,000 rpm): it crosses the mouth\nplane 19.6 in below the flat edge (the\nwindow starts at +1.4 in) and hits the\nHIVE body.'
            note_box(f, nbx - 10, nby - 10, 332, 122)
            f.para(nbx, nby, txt, 12, 'r', INK, lh=1.32)
            f.badge(nbx, nby + 120, '0 of 6,001 rpm values score', RED, WHITE, 12)
        else:
            txt = 'Window 3,582 – 4,120 rpm scores (green).\nSweet spot 3,851 rpm, 2.8 in clearance to\nthe nearest rim. Red lines miss: 3,300–\n3,550 rpm clip the CELL lip, 4,150–4,500 rpm\nclip the roof ridge and bounce back.'
            note_box(f, nbx - 10, nby - 10, 332, 108)
            f.para(nbx, nby, txt, 12, 'r', INK, lh=1.32)
            f.badge(nbx, nby + 106, '539 of 6,001 rpm values score', GREEN, WHITE, 12)
    f.save(os.path.join(FIG, 'fig2_trajectories.png'))


# =====================================================================
# Figure 3 — score map
# =====================================================================
def fig3():
    f = Fig(1600, 800)
    f.text(24, 18, 'Figure 3. Score map: which hood angle can score from which robot distance', 20, 'b')
    f.text(24, 46, 'One cell = 0.5° × 0.5 in. Green = some flywheel speed in 0–6,000 rpm scores; darker green = wider RPM window. Grey = no speed scores.', 13, 'r', MUTED)
    xs0, xs1, ys0, ys1 = 7.39, 44.47, 40.0, 70.0
    maxw = max([r[5] - r[4] for r in maprows if r[3] and r[4] is not None] or [1000])

    def cellcol(w):
        t = max(0.0, min(1.0, w / maxw))
        c0 = (220, 252, 231); c1 = (22, 101, 52)
        return tuple(int(c0[i] + (c1[i] - c0[i]) * t) for i in range(3))
    for k, st in enumerate((0, 1)):
        bx0 = 20 + k * 790
        f.rect(bx0, 76, bx0 + 770, 700, fill=WHITE, outline=GRID, w=1.2, r=10)
        f.text(bx0 + 760 - 14, 86, 'HIVE state %d' % st, 16, 'b', INK, anchor='ra')
        f.text(bx0 + 760 - 14, 106, 'audience-side CELL open (start)' if st == 0 else 'after the HIVE tips', 11.5, 'r', MUTED, anchor='ra')
        axes = Ax(bx0 + 74, 134, bx0 + 760, 632, xs0, xs1, ys0, ys1, equal=False)
        for r in maprows:
            if r[2] != st:
                continue
            a, y, ok, lo, hi = r[0], r[1], r[3], r[4], r[5]
            x0 = axes.X(y - 0.25); x1 = axes.X(y + 0.25)
            y0 = axes.Y(a + 0.25); y1 = axes.Y(a - 0.25)
            f.rect(x0, y0, x1 + 0.6, y1 + 0.6, fill=cellcol((hi or 0) - (lo or 0)) if ok else (243, 244, 246))
        for xv in range(10, 45, 5):
            p0, p1 = axes.P(xv, ys0), axes.P(xv, ys1)
            f.line(p0[0], p0[1], p1[0], p1[1], (255, 255, 255), 1, alpha=105)
        for av in range(40, 71, 5):
            p0, p1 = axes.P(xs0, av), axes.P(xs1, av)
            f.line(p0[0], p0[1], p1[0], p1[1], (255, 255, 255), 1, alpha=105)
        xticks(f, axes, range(10, 45, 5), 632 + 8)
        yticks(f, axes, range(40, 71, 5), axes.X(xs0) - 8)
        f.text((axes.X(xs0) + axes.X(xs1)) / 2, 668, 'robot centre distance from the audience wall (in)', 12.5, 'r', MUTED, anchor='mm')
        f.text(bx0 + 16, 112, 'launch angle (°)', 12, 'r', MUTED)
        p = [axes.P(xs0, ys0), axes.P(xs1, ys0), axes.P(xs1, ys1), axes.P(xs0, ys1)]
        f.poly(p, outline=(100, 116, 139), w=1.4)
        # old hood line
        p0, p1 = axes.P(xs0, 43.3), axes.P(xs1, 43.3)
        f.line(p0[0], p0[1], p1[0], p1[1], RED, 2.6, dash=(6, 4))
        f.badge(p1[0] - 250, p1[1] - 25, 'old hood 43.3° — no scoring cell', RED, WHITE, 11)
        # fixed hood line
        p0, p1 = axes.P(xs0, 56.3), axes.P(xs1, 56.3)
        f.line(p0[0], p0[1], p1[0], p1[1], GREEN, 2.8)
        hi_y = range_[str(st)]['hi']
        f.badge(p1[0] - 232, p1[1] + 5, 'fixed hood 56.3°: scores 7.4–%.1f in' % hi_y, GREEN, WHITE, 11)
        # min scoring angle marker + ML limit line
        minA = fine[str(st)]['minA']
        f.circle(axes.X(7.62), axes.Y(minA), 5, fill=WHITE, outline=GREEN_D, w=2)
        grid_ml = [g for g in mlm['grid'] if g[1] == st]
        over = [g[0] for g in grid_ml if g[2] >= 0.5]
        mlb = min(over)
        p0, p1 = axes.P(xs0, mlb), axes.P(xs1, mlb)
        f.line(p0[0], p0[1], p1[0], p1[1], (17, 24, 39), 1.6, dash=(2, 3))
        tx = axes.X(xs1) - 8
        f.text(tx, axes.Y(42.15), 'min scoring angle (physics): %.2f°  (○ on the left edge)' % minA, 11.5, 'b', (20, 83, 45), anchor='ra')
        f.line(tx - 330, axes.Y(41.25), tx - 306, axes.Y(41.25), (17, 24, 39), 1.8, dash=(2, 3))
        f.text(tx, axes.Y(41.0), 'ML surrogate limit: %.1f° (P(score) ≥ 0.5)' % mlb, 11.5, 'r', INK, anchor='ra')
    # colour bar in the bottom strip
    cbx, cby, cbw = 1130, 742, 180
    n = 40
    for i in range(n):
        t = i / (n - 1)
        c0 = (220, 252, 231); c1 = (22, 101, 52)
        cc = tuple(int(c0[j] + (c1[j] - c0[j]) * t) for j in range(3))
        f.rect(cbx + cbw * i / n, cby, cbx + cbw * (i + 1) / n + 0.5, cby + 12, fill=cc)
    f.rect(cbx, cby, cbx + cbw, cby + 12, outline=(100, 116, 139), w=1.2)
    f.text(cbx, cby - 6, '0', 11, 'r', MUTED, anchor='lb')
    f.text(cbx + cbw, cby - 6, '%d rpm' % round(maxw), 11, 'r', MUTED, anchor='rb')
    f.text(cbx + cbw + 12, cby + 6, 'window width', 11.5, 'b', INK, anchor='lm')
    f.text(40, 742, 'Grey cells: no flywheel speed 0–6,000 rpm scores from that pose.  Dotted dark line: the ML surrogate limit (Figure 5).', 12, 'r', MUTED)
    f.save(os.path.join(FIG, 'fig3_scoremap.png'))


# =====================================================================
# Figure 4 — robustness (Monte Carlo)
# =====================================================================
def fig4():
    f = Fig(1600, 720)
    f.text(24, 18, 'Figure 4. Robustness: 600 random parameter draws per test', 20, 'b')
    f.text(24, 46, 'Each draw changes grip, spin, ball mass, ball size, drag, lift, hood angle and robot distance within a generous range (see the paper, section 5).', 13, 'r', MUTED)
    bx0 = 20
    f.rect(bx0, 76, 1010, 700, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(bx0 + 16, 88, '(a) Share of draws that have a scoring window (both HIVE states)', 16, 'b')
    ys = ['7.39', '10', '12', '15', '18']
    old = [robust['old']['per'].get(k, {}).get('scored', 0) / 1200 * 100 for k in ys]
    new = [robust['new']['per'][k]['scored'] / 1200 * 100 for k in ys]
    f.rect(bx0 + 16, 122, bx0 + 40, 134, fill=RED)
    f.text(bx0 + 48, 118, 'old hood 43.3°', 12.5, 'b', RED)
    f.text(bx0 + 48, 135, '5 of 1,200 checks at 7.39 in; 0 elsewhere', 11.5, 'r', RED)
    f.rect(bx0 + 400, 122, bx0 + 424, 134, fill=GREEN)
    f.text(bx0 + 432, 118, 'fixed hood 56.3°', 12.5, 'b', GREEN_D)
    f.text(bx0 + 432, 135, '100% at 7.4–15 in; 50% at 18 in (state 1 only)', 11.5, 'r', GREEN_D)
    ax = Ax(bx0 + 84, 218, bx0 + 980, 620, 0, len(ys), 0, 100, equal=False)
    for pct in range(0, 101, 20):
        yy = ax.Y(pct)
        f.line(ax.X(0), yy, ax.X(len(ys)), yy, GRID, 1)
        f.text(ax.X(0) - 8, yy, '%d%%' % pct, 12, 'r', MUTED, anchor='rm')
    f.text(ax.X(0), 178, 'draws with a window (%)', 12, 'r', MUTED)
    for i, k in enumerate(ys):
        cx = ax.X(i + 0.5)
        wbar = (ax.X(i + 1) - ax.X(i)) * 0.30
        f.rect(cx - wbar - 4, ax.Y(old[i]), cx - 4, ax.Y(0), fill=RED if old[i] > 0 else (254, 226, 226), outline=RED, w=1.2)
        f.rect(cx + 4, ax.Y(new[i]), cx + wbar + 4, ax.Y(0), fill=GREEN, outline=GREEN_D, w=1.2)
        f.text(cx - wbar / 2 - 4, ax.Y(old[i]) - 6, ('%.1f%%' % old[i]) if old[i] > 0 else '0%', 11.5, 'b', RED, anchor='mb')
        f.text(cx + wbar / 2 + 4, ax.Y(new[i]) - 6, '%d%%' % round(new[i]), 11.5, 'b', GREEN_D, anchor='mb')
        f.text(cx, ax.Y(0) + 8, k, 12.5, 'b', INK, anchor='ma')
    f.text((ax.X(0) + ax.X(len(ys))) / 2, 668, 'robot centre distance from the audience wall (in)', 12.5, 'r', MUTED, anchor='mm')

    cx0 = 1030
    f.rect(cx0, 76, 1580, 700, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(cx0 + 16, 88, '(b) RPM window at 12 in, state 0', 16, 'b')
    ax2 = Ax(cx0 + 150, 150, cx0 + 535, 360, 3000, 4600, 0, 3, equal=False)
    for r in range(3000, 4601, 200):
        xx = ax2.X(r)
        f.line(xx, ax2.Y(0), xx, ax2.Y(3), GRID, 1)
        f.text(xx, ax2.Y(0) + 6, str(r), 11, 'r', MUTED, anchor='ma')
    rows = [('CAD (nominal)', 3581.8, 4120.1, GREEN), ('median of 600 draws', 3610, 4135, GREEN_D)]
    for i, (lab, lo, hi, col) in enumerate(rows):
        yy = ax2.Y(2.35 - i * 1.15)
        f.rect(ax2.X(lo), yy - 22, ax2.X(hi), yy + 22, fill=col, alpha=230, r=5)
        f.text(ax2.X(lo) - 10, yy, lab, 11.5, 'b', INK, anchor='rm')
        f.text(ax2.X(hi) + 8, yy, '%d–%d rpm' % (round(lo), round(hi)), 11.5, 'b', col, anchor='lm')
    f.text((ax2.X(3000) + ax2.X(4600)) / 2, 398, 'flywheel rpm (window where the shot scores)', 12, 'r', MUTED, anchor='mm')
    ty = 440
    f.text(cx0 + 22, ty, 'Window exists in 100% of draws at 7.4, 10, 12, 15 in (both states).', 12.5, 'b', INK)
    f.text(cx0 + 22, ty + 22, 'A fixed 4,000 rpm scores in only 60% of draws: pick the rpm from the', 12.5, 'r', INK)
    f.text(cx0 + 22, ty + 42, 'solver / window above, do not trust one fixed rpm.', 12.5, 'r', INK)
    f.rect(cx0 + 18, ty + 62, cx0 + 532, ty + 152, fill=(254, 242, 242), outline=(252, 165, 165), r=7)
    f.text(cx0 + 28, ty + 70, 'Old hood: the 5 scoring draws out of 600', 12.5, 'b', RED)
    f.para(cx0 + 28, ty + 90, 'All 5: state 1, robot at the wall (y = 7.39 in), 5,690–5,945 rpm, hood angle 43.8–44.1° (draw jitter), rim clearance 0.2–1.0 mm.', 11.5, 'r', INK, width=492)
    f.save(os.path.join(FIG, 'fig4_robustness.png'))


# =====================================================================
# Figure 5 — ML surrogate
# =====================================================================
def fig5():
    f = Fig(1600, 700)
    f.text(24, 18, 'Figure 5. Machine-learning check: a surrogate trained only on simulated shots finds the same limit', 20, 'b')
    f.text(24, 46, 'MLP (28 hidden units) on 24,000 simulated shots; inputs are only hood angle, robot distance, flywheel rpm and HIVE state, with 20% held out for testing.', 13, 'r', MUTED)
    bx0 = 20
    f.rect(bx0, 76, 1010, 690, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(bx0 + 16, 88, '(a) Highest predicted score probability over distance and rpm', 16, 'b')
    grid_ml = mlm['grid']
    ax = Ax(bx0 + 70, 150, bx0 + 960, 600, 40, 70, 0, 1, equal=False)
    for p in (0, 0.25, 0.5, 0.75, 1.0):
        yy = ax.Y(p)
        f.line(ax.X(40), yy, ax.X(70), yy, GRID, 1)
        f.text(ax.X(40) - 8, yy, '%.2f' % p, 11.5, 'r', MUTED, anchor='rm')
    for a in range(40, 71, 5):
        f.text(ax.X(a), ax.Y(0) + 8, str(a), 12, 'r', MUTED, anchor='ma')
    f.text(ax.X(40), 122, 'max P(score)', 12, 'r', MUTED)
    f.text(ax.X(40) + 116, 122, 'ML limit: state 0 = %.1f°, state 1 = %.1f°   (physics: %.2f° / %.2f°)' % (mlm['boundary'][0]['minAngleP50'], mlm['boundary'][1]['minAngleP50'], fine['0']['minA'], fine['1']['minA']), 11.5, 'r', MUTED)
    f.line(ax.X(40), ax.Y(0.5), ax.X(70), ax.Y(0.5), INK, 1.4, dash=(5, 4))
    f.text(ax.X(70) - 4, ax.Y(0.5) - 8, 'P = 0.5', 11, 'b', INK, anchor='rb')
    cols = {0: BLUE, 1: AMBER}
    for st in (0, 1):
        pts = [ax.P(g[0], g[2]) for g in grid_ml if g[1] == st]
        f.poly(pts, outline=cols[st], w=3)
    f.line(ax.X(43.3), ax.Y(0), ax.X(43.3), ax.Y(1), RED, 2.6, dash=(6, 4))
    f.badge(ax.X(43.3) - 106, ax.Y(0.88) + 6, 'old hood 43.3°', RED, WHITE, 12)
    f.line(ax.X(56.3), ax.Y(0), ax.X(56.3), ax.Y(1), GREEN, 2.8)
    f.badge(ax.X(56.3) + 8, ax.Y(0.88) + 6, 'fixed hood 56.3°', GREEN, WHITE, 12)
    lx, ly = ax.X(40) + 8, ax.Y(0.16)
    note_box(f, lx, ly, 142, 50, alpha=235)
    f.line(lx + 10, ly + 12, lx + 32, ly + 12, BLUE, 3.5)
    f.text(lx + 38, ly + 4, 'HIVE state 0', 12, 'b', BLUE)
    f.line(lx + 10, ly + 32, lx + 32, ly + 32, AMBER, 3.5)
    f.text(lx + 38, ly + 24, 'HIVE state 1', 12, 'b', AMBER)
    f.text((ax.X(40) + ax.X(70)) / 2, 640, 'launch angle (hood angle, °)', 12.5, 'r', MUTED, anchor='mm')
    cx0 = 1030
    f.rect(cx0, 76, 1580, 690, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(cx0 + 16, 88, '(b) What the model uses, and how well it tests', 16, 'b')
    imp = mlm['importance_auc_drop']
    order = sorted(imp.items(), key=lambda kv: -kv[1])
    ax2 = Ax(cx0 + 110, 136, cx0 + 540, 380, 0, max(v for _, v in order) * 1.15, 0, len(order), equal=False)
    for i, (nm, v) in enumerate(order):
        yy = ax2.Y(len(order) - i - 0.5)
        f.rect(ax2.X(0), yy - 16, ax2.X(v), yy + 16, fill=(100, 116, 139), r=4)
        f.text(ax2.X(0) - 8, yy, nm, 12.5, 'b', INK, anchor='rm')
        f.text(ax2.X(v) + 6, yy, '%.2f' % v, 11.5, 'r', MUTED, anchor='lm')
    f.text(cx0 + 320, 392, 'permutation importance (AUC drop when an input is shuffled)', 11.5, 'r', MUTED, anchor='mm')
    m = mlm['mlp']
    lr = mlm['logreg']
    ty = 430
    f.rect(cx0 + 18, ty, cx0 + 532, ty + 228, fill=FAINT, outline=GRID, r=8)
    f.text(cx0 + 30, ty + 12, 'Held-out test set (6,000 shots, 2.2% score)', 12.5, 'b', INK)
    lines = [
        'MLP:      accuracy %.1f%%   precision %.2f   recall %.2f' % (m['acc'] * 100, m['precision'], m['recall']),
        '               F1 %.2f   AUC %.3f   (139 scoring shots in the test set)' % (m['f1'], m['auc']),
        'Logistic regression: AUC %.2f, recalls none of the scores (F1 0).' % lr['auc'],
        '',
        'P(score) at 43.3°, best over distance and rpm:  %.4f (state 0),  %.3f (state 1)' % (mlm['pBest43_3']['0'], mlm['pBest43_3']['1']),
        'P(score) at 56.3°, best over distance and rpm:  %.2f (state 0),  %.2f (state 1)' % (mlm['pBest56_3']['0'], mlm['pBest56_3']['1']),
    ]
    yy = ty + 36
    for ln in lines:
        f.text(cx0 + 30, yy, ln, 11.5, 'r', INK)
        yy += 22
    f.text(cx0 + 30, ty + 176, 'The surrogate is a consistency check: it was not given the mouth geometry:', 11.5, 'r', MUTED)
    f.text(cx0 + 30, ty + 194, 'it learned the angle limit from simulated shots alone.', 11.5, 'r', MUTED)
    f.save(os.path.join(FIG, 'fig5_ml.png'))


# =====================================================================
# Figure 6 — what to reprint, what to reuse
# =====================================================================
def guide_path(ax):
    hook_c = (2.205, 7.731)
    po = [polar(*hook_c, 1.170, a) for a in [180 - 90 * i / 20 for i in range(21)]]
    po += [polar(SHX, SHZ, 4.173, a) for a in [-90 + (NEW_A + 90) * i / 40 for i in range(41)]]
    pi = [polar(SHX, SHZ, 3.801, a) for a in [NEW_A - (NEW_A + 90) * i / 40 for i in range(41)]]
    pi += [polar(*hook_c, 0.787, a) for a in [90 + 90 * i / 20 for i in range(21)]]
    return po, pi


def fig6():
    f = Fig(1600, 980)
    f.text(24, 18, 'Figure 6. What to reprint and what to reuse', 20, 'b')
    f.text(24, 46, 'Green = print new (2 parts). Blue = old prints, same shape, turn them +13° with the hood. Amber = old print, check the fit.', 13, 'r', MUTED)

    # ---------- (a) side view schematic ----------
    f.rect(20, 76, 520, 636, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(36, 88, '(a) Where each print sits (side view)', 16, 'b')
    ax = Ax(40, 112, 506, 520, 0.3, 6.2, 8.25, 15.45)
    c = ax.P(SHX, SHZ)
    wband(f, ax, SHX, SHZ, 3.00, RHOOD, -92, NEW_A, BLUE, alpha=105, outline=BLUE, w=1.6)
    wband(f, ax, SHX, SHZ, RRAIL, 4.173, -90, -60, GREEN, alpha=230, outline=GREEN_D, w=1.5)
    wband(f, ax, SHX, SHZ, RRAIL, 4.173, -60, NEW_A, GREEN, alpha=150, outline=GREEN_D, w=1.5)
    f.circle(c[0], c[1], RDRUM * ax.s, fill=(226, 232, 240), outline=(100, 116, 139), w=2)
    f.circle(c[0], c[1], 3, fill=INK)
    f.text(c[0] - 4, c[1] - RDRUM * ax.s * 0.45, 'drum', 11, 'b', (51, 65, 85), anchor='mm')

    def mark(x, y, n, col):
        f.circle(x, y, 12, fill=col, outline=WHITE, w=2)
        f.text(x, y, str(n), 13, 'b', WHITE, anchor='mm')
    p1 = ax.P(*polar(SHX, SHZ, 3.99, -62)); mark(p1[0], p1[1], 1, GREEN_D)
    p2 = ax.P(*polar(SHX, SHZ, 3.35, -62)); mark(p2[0], p2[1], 2, BLUE_D)
    lk = ax.P(*polar(SHX, SHZ, 2.62, -24))
    f.circle(lk[0], lk[1], 5, fill=AMBER)
    bx, by = ax.X(4.35), ax.Y(12.2)
    f.line(lk[0], lk[1], bx + 14, by + 44, AMBER, 1.5, dash=(4, 3))
    f.rect(bx, by, bx + 160, by + 44, fill=(255, 251, 235), outline=AMBER, w=1.6, r=6)
    f.text(bx + 10, by + 7, 'Hood Lock (print)', 11.5, 'b', AMBER)
    f.text(bx + 10, by + 24, 'x 36 … 54 mm', 10.5, 'r', MUTED)
    mark(bx - 14, by + 22, 3, AMBER)
    rows = [(GREEN_D, 1, 'Ball Guides — Left + Right', 'REPRINT 2×', GREEN, GREEN_L),
            (BLUE_D, 2, 'Hood plates L/R, Rack Gear, Right Hood Part', 'REUSE, turn +13°', BLUE, BLUE_L),
            (AMBER, 3, 'Hood Lock (print)', 'REUSE, check fit', AMBER, AMBER_L)]
    for i, (col, n, name, action, txtcol, bg) in enumerate(rows):
        yy = 532 + i * 34
        f.rect(32, yy, 510, yy + 30, fill=bg, alpha=150, outline=GRID, r=6)
        f.circle(50, yy + 15, 10, fill=col)
        f.text(50, yy + 15, str(n), 12, 'b', WHITE, anchor='mm')
        f.text(68, yy + 7, name, 11.5, 'b', INK)
        f.text(508, yy + 8, action, 11.5, 'b', txtcol, anchor='ra')

    # ---------- (b) the ball guide itself ----------
    f.rect(540, 76, 1580, 636, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(556, 88, '(b) The new ball guide (one side; the other side is the mirror)', 16, 'b')
    ax2 = Ax(560, 112, 1560, 630, 0.95, 6.05, 6.35, 12.6)
    po, pi = guide_path(ax2)
    f.poly([ax2.P(*q) for q in po + pi], fill=GREEN_L, outline=GREEN_D, w=2.2)
    wband(f, ax2, SHX, SHZ, RRAIL, 4.173, -60, NEW_A, GREEN, alpha=185, outline=GREEN_D, w=1.6)
    wband(f, ax2, SHX, SHZ, RRAIL, 4.173, -60, OLD_A, RED, alpha=70, outline=RED, w=1.6)
    f.dashed_poly([ax2.P(*polar(SHX, SHZ, 4.173, -60 + (NEW_A + 60) * i / 30)) for i in range(31)], RED, 1.6, (4, 3))
    warc(f, ax2, SHX, SHZ, RRAIL, -60, OLD_A, RED, 2.0, dash=(5, 4))
    # labels (panel pixels: ox=848.5, oy=112, s=82.9)
    hc = ax2.P(1.03, 7.73)
    f.text(866, 560, 'hook end unchanged', 12.5, 'b', GREEN_D)
    f.text(866, 577, '(entry + same mounting holes)', 11, 'r', GREEN_D)
    f.line(954, 556, hc[0] + 8, hc[1] + 4, GREEN_D, 1.1)
    f.text(1004, 462, 'rail: unchanged −90° … −60°', 12, 'b', GREEN_D)
    f.text(872, 148, 'NEW swept section: −60° … −33.7°', 13, 'b', GREEN_D)
    f.text(872, 167, 'the rail is 13° longer than the old part', 11.5, 'r', GREEN_D)
    f.line(1130, 172, 1180, 318, GREEN_D, 1.1)
    f.text(1136, 270, '13° = 21.9 mm', 12.5, 'b', INK, anchor='ra')
    rdim = 3.52
    warc(f, ax2, SHX, SHZ, rdim, OLD_A, NEW_A, INK, 1.8, n=20)
    for ang in (OLD_A, NEW_A):
        a0 = ax2.P(*polar(SHX, SHZ, rdim - 0.12, ang)); a1 = ax2.P(*polar(SHX, SHZ, rdim + 0.16, ang))
        f.line(a0[0], a0[1], a1[0], a1[1], INK, 1.6)
    oe = ax2.P(*polar(SHX, SHZ, RRAIL, OLD_A)); ne = ax2.P(*polar(SHX, SHZ, RRAIL + 0.02, NEW_A))
    f.text(1328, 236, 'new end −33.7°', 12.5, 'b', GREEN_D)
    f.line(1334, 252, ne[0] + 2, ne[1] - 2, GREEN_D, 1.1)
    gp = ax2.P(*polar(SHX, SHZ, (RRAIL + RHOOD) / 2, -29.2))
    f.line(gp[0], gp[1] - 9, gp[0], gp[1] + 9, INK, 2.6)
    f.text(1358, 138, 'gap to hood lip:', 12, 'b', INK)
    f.text(1358, 155, '1.65 mm (0.065 in)', 11.5, 'r', INK)
    f.line(1354, 162, gp[0] + 4, gp[1] - 8, INK, 1.1)
    f.text(1300, 352, 'old end −46.7°', 12.5, 'b', RED)
    f.line(1296, 360, oe[0] + 2, oe[1], RED, 1.1)
    f.text(1300, 370, 'old tip −60° … −46.7° removed', 11.5, 'r', RED)
    f.badge(560, 594, 'PRINT 2×: Left + Right guide (green = new)', GREEN_D, WHITE, 12)

    # ---------- (c) x-range map ----------
    f.rect(20, 652, 1580, 968, fill=WHITE, outline=GRID, w=1.2, r=10)
    f.text(36, 664, '(c) Where the parts sit across the robot width (x, mm from the ball centre plane)', 16, 'b')
    ax3 = Ax(210, 700, 1545, 936, -62, 62, 0, 9, equal=False)
    f.rect(ax3.X(-35.6), ax3.Y(8.6), ax3.X(35.6), ax3.Y(0.2), fill=(254, 240, 138), alpha=120)
    f.text(ax3.X(0), ax3.Y(8.2), 'POLLEN ball 2.8 in (71.1 mm) wide: x −35.6 … +35.6 mm', 10.5, 'b', (120, 90, 10), anchor='mm')
    bars = [
        (7.5, 'Left Ball Guide', 11.7, 26.0, GREEN, GREEN_D, 'REPRINT'),
        (6.7, 'Right Ball Guide', -26.0, -11.7, GREEN, GREEN_D, 'REPRINT'),
        (5.9, 'Hood Rack Gear', 25.5, 42.5, BLUE, BLUE_D, 'reuse'),
        (5.1, 'Right Hood Part', -42.7, -25.4, BLUE, BLUE_D, 'reuse'),
        (4.3, 'Left Hood Plate', 42.0, 45.2, BLUE, BLUE_D, 'reuse'),
        (3.5, 'Right Hood Plate', -45.2, -42.0, BLUE, BLUE_D, 'reuse'),
        (2.7, 'Hood Lock (print)', 36.0, 54.2, AMBER, AMBER, 'CHECK FIT'),
    ]
    for row, name, x0, x1, col, col2, act in bars:
        yy = ax3.Y(row - 0.1)
        f.rect(ax3.X(x0), yy - 12, ax3.X(x1), yy + 12, fill=col, alpha=220, outline=col2, r=3)
        wide = ax3.X(x1) - ax3.X(x0) > 120
        actcol = AMBER if act == 'CHECK FIT' else (col2 if col != GREEN else GREEN_D)
        if x0 >= 0:
            if wide:
                f.text(ax3.X(x0) + 6, yy + 1, name, 11.5, 'b', WHITE, anchor='lm')
                f.text(ax3.X(x1) + 8, yy + 1, act, 10.5, 'b', actcol, anchor='lm')
            else:
                nx = ax3.X(x1) + 8
                f.text(nx, yy + 1, name, 11.5, 'b', INK, anchor='lm')
                f.text(nx + f.text_w(name, 11.5, 'b') + 8, yy + 1, act, 10.5, 'b', actcol, anchor='lm')
        else:
            if wide:
                f.text(ax3.X(x1) - 6, yy + 1, name, 11.5, 'b', WHITE, anchor='rm')
                f.text(ax3.X(x0) - 8, yy + 1, act, 10.5, 'b', actcol, anchor='rm')
            else:
                nx = ax3.X(x0) - 8
                f.text(nx, yy + 1, name, 11.5, 'b', INK, anchor='rm')
                f.text(nx - f.text_w(name, 11.5, 'b') - 8, yy + 1, act, 10.5, 'b', actcol, anchor='rm')
    for xv in range(-60, 61, 20):
        xx = ax3.X(xv)
        f.line(xx, ax3.Y(0.2), xx, ax3.Y(8.6), GRID, 1)
        f.text(xx, ax3.Y(0) + 5, str(xv), 11, 'r', MUTED, anchor='ma')
    f.line(ax3.X(0), ax3.Y(0.2), ax3.X(0), ax3.Y(8.6), (100, 116, 139), 1.2, dash=(4, 3))
    f.text(ax3.X(0), ax3.Y(0) + 19, 'x (mm) — 0 = ball centre plane', 11.5, 'r', MUTED, anchor='ma')
    f.save(os.path.join(FIG, 'fig6_parts.png'))


def fig7():
    f = Fig(1600, 1020)
    f.text(24, 18, 'Figure 7. Build guide: fit the fixed hood in 6 steps', 20, 'b')
    f.text(24, 46, 'Only the two ball guides are new prints. The hood, rack gear and right hood part are the same prints, turned +13°.', 13, 'r', MUTED)
    cards = [(20, 76), (545, 76), (1070, 76), (20, 540), (545, 540), (1070, 540)]
    W, H = 510, 446
    titles = ['1. Print the 2 new ball guides', '2. Remove the old ball guides', '3. Turn the hood +13°',
              '4. Fit the new guides', '5. Check the Hood Lock', '6. Set the speed and test']
    for i, (cx, cy) in enumerate(cards):
        f.rect(cx, cy, cx + W, cy + H, fill=WHITE, outline=GRID, w=1.2, r=10)
        f.circle(cx + 30, cy + 30, 17, fill=INK)
        f.text(cx + 30, cy + 30, str(i + 1), 17, 'b', WHITE, anchor='mm')
        f.text(cx + 56, cy + 20, titles[i], 15.5, 'b', INK)

    # ---- step 1: print the guide ----
    cx, cy = cards[0]
    ax = Ax(cx + 26, cy + 62, cx + W - 26, cy + 286, 0.8, 5.75, 6.3, 11.1)
    po, pi = guide_path(ax)
    f.poly([ax.P(*q) for q in po + pi], fill=GREEN_L, outline=GREEN_D, w=2)
    wband(f, ax, SHX, SHZ, RRAIL, 4.173, -60, NEW_A, GREEN, alpha=170, outline=GREEN_D, w=1.2)
    p = ax.P(*polar(SHX, SHZ, 3.72, NEW_A))
    f.text(p[0] + 10, p[1] - 14, 'new end −33.7°', 11.5, 'b', GREEN_D)
    f.text(cx + 246, cy + 262, 'hook (unchanged)', 11.5, 'r', GREEN_D)
    f.arrow(cx + 244, cy + 270, cx + 228, cy + 270, GREEN_D, 1.5, 7)
    f.badge(cx + 28, cy + 290, 'PRINT 2×: Left + Right (mirror)', GREEN_D, WHITE, 12)
    f.para(cx + 24, cy + 326, 'Use master2.step (fixed CAD). Each guide is 10.6 cm³. Keep the hook end as it is; the rail is 13° longer.', 12.5, 'r', INK, width=W - 48)

    # ---- step 2: remove old guides ----
    cx, cy = cards[1]
    ax = Ax(cx + 26, cy + 62, cx + W - 26, cy + 286, 0.8, 5.75, 6.3, 11.1)
    po, pi = guide_path(ax)
    f.poly([ax.P(*q) for q in po + pi], fill=(241, 245, 249), outline=(148, 163, 184), w=1.8)
    wband(f, ax, SHX, SHZ, RRAIL, 4.173, -60, OLD_A, (203, 213, 225), alpha=255, outline=(148, 163, 184), w=1.4)
    p = ax.P(*polar(SHX, SHZ, 3.99, -52.5))
    f.line(p[0] - 15, p[1] - 15, p[0] + 15, p[1] + 15, RED, 5)
    f.line(p[0] + 15, p[1] - 15, p[0] - 15, p[1] + 15, RED, 5)
    p = ax.P(5.72, 10.95)
    f.text(p[0], p[1], 'old rail end −46.7°', 11.5, 'b', RED, anchor='ra')
    f.text(p[0], p[1] + 15, '(rail 13° too short)', 10.5, 'r', RED, anchor='ra')
    pe = ax.P(*polar(SHX, SHZ, 3.99, OLD_A))
    f.line(p[0] - 8, p[1] + 32, pe[0] + 2, pe[1] - 10, RED, 1.1)
    f.para(cx + 24, cy + 300, 'Take off the old Left and Right Ball Guides. Keep the hook screws and washers: the new guides use the same hook and holes.', 12.5, 'r', INK, width=W - 48)

    # ---- step 3: turn the hood ----
    cx, cy = cards[2]
    ax = Ax(cx + 26, cy + 62, cx + W - 26, cy + 286, 0.9, 5.6, 8.45, 13.3)
    for ang, col in ((OLD_A, RED), (NEW_A, GREEN)):
        q0 = polar(SHX, SHZ, RRAIL + 0.42, ang); q1 = polar(SHX, SHZ, RRAIL + 0.74, ang)
        a0 = ax.P(*q0); a1 = ax.P(*q1)
        f.line(a0[0], a0[1], a1[0], a1[1], col, 2.4)
    warc(f, ax, SHX, SHZ, RRAIL + 0.20, -90, OLD_A, (148, 163, 184), 4, n=40, alpha=255)
    warc(f, ax, SHX, SHZ, RRAIL + 0.08, -90, NEW_A, AMBER, 9, n=40)
    warc(f, ax, SHX, SHZ, RRAIL + 0.55, OLD_A + 1.5, NEW_A - 1.5, RED, 3.2, n=24)
    for ang in (OLD_A + 1.5, NEW_A - 1.5):
        pe = polar(SHX, SHZ, RRAIL + 0.55, ang)
        f.circle(ax.X(pe[0]), ax.Y(pe[1]), 4, fill=RED)
    c = ax.P(SHX, SHZ)
    f.circle(c[0], c[1], 4.5, fill=INK)
    f.text(c[0] + 10, c[1] - 2, 'shaft (hood turns about this)', 11, 'r', MUTED)
    f.text(cx + 40, cy + 118, '(grey = old hood position)', 11, 'r', MUTED)
    f.text(cx + 364, cy + 258, 'old lip 43.3°', 11.5, 'b', RED)
    p = ax.P(*polar(SHX, SHZ, RRAIL + 0.95, NEW_A)); f.text(p[0] + 8, p[1] - 24, 'new lip 56.3°', 12, 'b', GREEN)
    p = ax.P(*polar(SHX, SHZ, RRAIL + 0.62, -39)); f.text(p[0] + 10, p[1] - 6, '+13°', 16, 'b', RED)
    f.para(cx + 24, cy + 300, 'Loosen the hood clamp bolts (2 on each hood plate). Turn the hood group 13° about the flywheel shaft. The lip moves 21.5 mm along its arc (14.3 mm straight) and the release point rises 10.9 mm. Tighten.', 12.3, 'r', INK, width=W - 48)

    # ---- step 4: fit new guides ----
    cx, cy = cards[3]
    ax = Ax(cx + 26, cy + 66, cx + W - 26, cy + 304, 2.0, 5.6, 8.55, 11.45)
    warc(f, ax, SHX, SHZ, RRAIL, -90, -60, BLUE, 8, n=40)
    warc(f, ax, SHX, SHZ, RRAIL, -60, NEW_A, GREEN, 8, n=30)
    warc(f, ax, SHX, SHZ, RHOOD, -90, NEW_A, AMBER, 6, n=50)
    for ang, col in ((-60, MUTED), (NEW_A, GREEN)):
        p0 = ax.P(*polar(SHX, SHZ, RRAIL - 0.20, ang)); p1 = ax.P(*polar(SHX, SHZ, RRAIL + 0.22, ang))
        f.line(p0[0], p0[1], p1[0], p1[1], col, 2)
    p = ax.P(5.55, 11.28)
    f.text(p[0], p[1], 'both rails end at the hood lip', 12, 'b', GREEN_D, anchor='ra')
    f.text(p[0], p[1] + 15, 'gap rail ↔ lip = 1.65 mm (0.065 in)', 11, 'r', INK, anchor='ra')
    pe = ax.P(*polar(SHX, SHZ, RRAIL, NEW_A + 4))
    pe2 = ax.P(*polar(SHX, SHZ, RHOOD, NEW_A + 4))
    f.line(pe[0], pe[1], pe2[0], pe2[1], INK, 2.6)
    f.line(p[0] - 150, p[1] + 32, pe[0] + 4, pe[1] + 2, INK, 1.1)
    p = ax.P(4.55, 9.45)
    f.text(p[0], p[1], 'hood lip (amber arc)', 11, 'b', AMBER, anchor='ma')
    f.para(cx + 24, cy + 318, 'Put each new guide on the same hook. Check that both rail ends sit at the hood lip with the same small 1.65 mm gap as the CAD. Tighten the guide screws; the ball must slide freely between the rails and the drum.', 12.3, 'r', INK, width=W - 48)

    # ---- step 5: hood lock ----
    cx, cy = cards[4]
    ax = Ax(cx + 26, cy + 62, cx + W - 26, cy + 286, 0, 10, 0, 7, equal=False)
    for k in range(12):
        x = 1.0 + k * 0.62
        f.poly([ax.P(x, 3.9), ax.P(x + 0.31, 4.45), ax.P(x + 0.62, 3.9)], fill=(203, 213, 225), outline=(100, 116, 139), w=1.2)
    f.rect(ax.X(0.6), ax.Y(3.9), ax.X(8.6), ax.Y(3.1), fill=(226, 232, 240), outline=(100, 116, 139), w=1.4)
    f.poly([ax.P(1.6, 4.5), ax.P(3.0, 4.9), ax.P(3.0, 5.6), ax.P(1.6, 5.9)], fill=AMBER_L, outline=AMBER, w=2)
    f.circle(ax.X(3.05), ax.Y(4.42), 8, fill=RED)
    f.text(ax.X(3.3), ax.Y(6.3), 'Hood Lock (print)', 12, 'b', AMBER)
    f.text(ax.X(3.3), ax.Y(5.6), 'touch at one tooth: 0.47 mm³', 11.5, 'r', RED)
    f.text(ax.X(3.3), ax.Y(0.65), 'turned rack gear (teeth moved +13°)', 11, 'r', MUTED)
    f.para(cx + 24, cy + 300, 'The turned rack gear now touches the Hood Lock by 0.47 mm³ (it was 0.45 mm clear). Turn the hood through its full range by hand. If the lock catches, sand the lock face a little until the hood moves freely.', 12.3, 'r', INK, width=W - 48)

    # ---- step 6: set rpm and test ----
    cx, cy = cards[5]
    ax = Ax(cx + 30, cy + 70, cx + W - 30, cy + 262, 0, 10, 0, 6, equal=False)
    rows = [('10 in', '3,297 – 3,811', '3,554'), ('12 in', '3,582 – 4,120', '3,851'), ('15 in', '4,532 – 5,050', '4,791')]
    f.text(ax.X(0.5), ax.Y(5.0), 'distance', 11.5, 'b', MUTED)
    f.text(ax.X(3.4), ax.Y(5.0), 'rpm window', 11.5, 'b', MUTED)
    f.text(ax.X(7.1), ax.Y(5.0), 'sweet spot', 11.5, 'b', MUTED)
    for i, (d, w, s) in enumerate(rows):
        yy = ax.Y(4.0 - i * 1.05)
        f.line(ax.X(0.4), yy - 20, ax.X(9.6), yy - 20, GRID, 1)
        f.text(ax.X(0.5), yy, d, 12.5, 'b', INK)
        f.text(ax.X(3.4), yy, w + ' rpm', 12.5, 'b', GREEN_D)
        f.text(ax.X(7.1), yy, s + ' rpm', 12.5, 'r', INK)
    f.text(ax.X(0.5), ax.Y(0.35), 'state 0 (first CELL up); after a tip use the state-1 window', 10.5, 'r', MUTED)
    f.para(cx + 24, cy + 300, 'Hood is now 56.3° (was 43.3°). Set the flywheel from the app solver for your distance; shoot from 10–16 in (state 0). Balls must enter the open CELL: the green window is the proof.', 12.3, 'r', INK, width=W - 48)
    f.save(os.path.join(FIG, 'fig7_build.png'))


if __name__ == '__main__':
    which = sys.argv[1:] or ['1', '2', '3', '4', '5', '6', '7']
    fns = {'1': fig1, '2': fig2, '3': fig3, '4': fig4, '5': fig5, '6': fig6, '7': fig7}
    for w in which:
        fns[w]()
    print('figs done', which)
