"""Regenerate biobuzz-xray/src/cad2d.js from the ORIGINAL robot CAD (run: python tools/extract_cad2d.py [path/to.step]).
Default source: '../Master Assembly (1).before-hood-fix.step' (the robot as built: original hood, original ball guides,
Launch Ramp and Hood Lock). The extracted drawing and the app model both describe this original CAD.

Needs Python 3 with OCP (OpenCASCADE: pip install cadquery-ocp) and PIL.  If OCP is not importable directly, set
the environment variable OCP_PKG to the folder that holds the OCP package (it is put on sys.path).
Takes about 6-9 minutes (STEP read + transfer ~ 150-500 s).

Drawing: the robot CAD cut at the mid-plane x = 0, near half (x < 0) removed, seen from the right side.
App frame (inches): F = -y_cad / 25.4, z = (z_cad + 10.2) / 25.4.

  A. read the STEP, free shape 'Master Assembly' (541 solids); keep solids of 2500 mm3 and more (113 solids,
     428 screws/shims/bearings/spacers dropped); classify each by its bounding box + volume only:
       guide   Left Ball Guide (x 11..26 mm, z 7.6..10.8 in): its rails turn with the hood, its hook stays fixed
       QA      every kept solid (volume >= 2500 mm3) is listed in meta.qa.parts with its bounding box, volume and
               layer.  Root-level parts that are not inside a named product in the STEP ('Launch Ramp (print)',
               'Hood Lock (print)') are in that list too: the app tests look for them, so they cannot drop out unseen.
       hood    Left Hood Plate + Hood Rack Gear (x 27.5..45.5 mm above the turret deck)
       drive   mecanum wheels, wheel pulleys/belts, odo pod (bottom edge z < 0.62 in), 60T GT2 + 155T belt
       midtake Simba's Wheel rollers, Left Ramp chute, Ramp Plate (and centre rollers), cut by the plane
       shooter nothing else special: everything above the turret deck (z > 7.55 in): drum, plates, pulleys, motor
       struct  the rest (side plates, wedges, belly plate, turret deck + ring gear, frames)
  B. hidden-line removal of the far half (x > 0) per layer (exact HLRBRep, edges sampled at 0.04 mm)
  C. section of the 29 solids that cross x = 0 with the plane x = 0 (edges sampled at 0.03 mm)
  D. join the section edges into loops; the closed loops are the hatched cut faces
  E. Douglas-Peucker simplification (0.004 in), write src/cad2d.js
"""
import json
import math
import os
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.normpath(os.path.join(PROJ, '..', 'Master Assembly (1).before-hood-fix.step'))
OUT = os.path.join(PROJ, 'src', 'cad2d.js')
TMP = os.environ.get('CAD2D_TMP') or tempfile.mkdtemp(prefix='cad2d_')
if os.environ.get('OCP_PKG'):
    if os.environ.get('OCP_PKG'):
    sys.path.insert(0, os.environ['OCP_PKG'])
T0 = time.time()

from OCP.BRep import BRep_Builder
from OCP.BRepAdaptor import BRepAdaptor_Curve
from OCP.BRepAlgoAPI import BRepAlgoAPI_Section
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepGProp import BRepGProp
from OCP.BRepTools import BRepTools
from OCP.Bnd import Bnd_Box
from OCP.GCPnts import GCPnts_QuasiUniformDeflection
from OCP.GProp import GProp_GProps
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TCollection import TCollection_ExtendedString
from OCP.TDataStd import TDataStd_Name
from OCP.TDF import TDF_ChildIterator
from OCP.TDocStd import TDocStd_Document
from OCP.TopAbs import TopAbs_EDGE, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopoDS import TopoDS, TopoDS_Compound
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ShapeTool
from OCP.gp import gp_Dir, gp_Pln, gp_Pnt

SH_F, SH_Z = 2.205, 12.691          # flywheel shaft (in)
HOOD_ANGLE = 43.3                   # hood angle of the source CAD: rail ends / hood lip at -46.7 deg about the shaft (original hood)


def log(*a):
    print('[%5.0fs]' % (time.time() - T0), *a, flush=True)


def label_name(lab):
    a = TDataStd_Name()
    return a.Get().ToExtString() if lab.FindAttribute(TDataStd_Name.GetID_s(), a) else ''


def bbox(shape):
    b = Bnd_Box()
    BRepBndLib.AddOptimal_s(shape, b, False, False)
    p0, p1 = b.CornerMin(), b.CornerMax()
    return (p0.X(), p1.X(), p0.Y(), p1.Y(), p0.Z(), p1.Z())


def volume(shape):
    g = GProp_GProps()
    BRepGProp.VolumeProperties_s(shape, g)
    return g.Mass()


def compound(shapes):
    c = TopoDS_Compound()
    bb = BRep_Builder()
    bb.MakeCompound(c)
    for x in shapes:
        bb.Add(c, x)
    return c


def layer_of(q, vol):
    x0, x1, y0, y1, z0, z1 = q
    a0, a1 = (z0 + 10.2) / 25.4, (z1 + 10.2) / 25.4           # app z (in)
    if 10.0 <= x0 <= 27.5 and x1 <= 27.5 and 7.6 <= a0 <= 8.0 and a1 <= 10.8 and vol > 4000:
        return 'guide'                                        # Left Ball Guide (hook + rails; the rails turn with the hood)
    if x0 >= 27.5 and x1 <= 45.5 and a0 >= 8.5 and a1 <= 14.5 and vol > 4000:
        return 'hood'                                         # Hood Rack Gear + Left Hood Plate
    if a0 < 0.62:
        return 'drive'                                        # wheels, wheel pulleys/belts, odo pod
    if x0 >= 114 and x1 <= 129 and a0 >= 2.5 and a1 <= 6.5 and vol > 3000:
        return 'drive'                                        # 60T GT2 pulley + 155T 2M belt
    if x0 >= 15.5 and x1 <= 60.5 and a1 <= 7.15 and vol > 3000:
        return 'midtake'                                      # Simba's Wheel rollers, Left Ramp
    if x0 < 0 < x1 and 1.0 <= a1 <= 2.3 and a0 >= 0.6:
        return 'midtake'                                      # Ramp Plate (cut)
    if -8.1 <= x0 and x1 <= 8.1 and 11000 < vol < 19000 and a1 <= 7.1 and a0 >= 3.0:
        return 'midtake'                                      # Simba's Wheel centre rollers (cut)
    if a0 >= 7.55:
        return 'shooter'                                      # anything above the turret deck
    return 'struct'


# ---------------------------------------------------------------- A. read + classify
log('reading', SRC)
doc = TDocStd_Document(TCollection_ExtendedString('MDTV-XCAF'))
rd = STEPCAFControl_Reader()
rd.SetNameMode(True); rd.SetColorMode(False); rd.SetLayerMode(False); rd.SetPropsMode(False)
if rd.ReadFile(SRC) != IFSelect_RetDone:
    raise SystemExit('read failed')
if not rd.Transfer(doc):
    raise SystemExit('transfer failed')
st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
root = None
it = TDF_ChildIterator(st.BaseLabel(), True)
while it.More():
    lab = it.Value(); it.Next()
    if XCAFDoc_ShapeTool.IsFree_s(lab) and label_name(lab).strip() == 'Master Assembly':
        root = lab; break
if root is None:
    raise SystemExit('no free shape "Master Assembly"')
solids = []
ex = TopExp_Explorer(XCAFDoc_ShapeTool.GetShape_s(root), TopAbs_SOLID)
while ex.More():
    solids.append(TopoDS.Solid(ex.Current())); ex.Next()
keep = []
for s in solids:
    q, v = bbox(s), volume(s)
    if v >= 2500.0:
        keep.append((s, q, v, layer_of(q, v)))
log('solids %d, kept %d' % (len(solids), len(keep)))
# ---------------------------------------------------------------- QA: part inventory of the kept solids
# Every kept solid (volume >= 2500 mm3) is listed in meta.qa.parts with its bounding box (in), volume (mm3) and layer.
# The app tests check this list against the model (drum, Launch Ramp, hood, guides ...).  A root-level part that is not
# inside a named product in the STEP (e.g. "Launch Ramp (print)", "Hood Lock (print)") can therefore never drop out of
# the app unseen again: it is in the list, and the tests look for it.
qa_parts = []
for i, (s, q, v, lay) in enumerate(keep):
    x0, x1, y0, y1, z0, z1 = q
    qa_parts.append([round(-y1 / 25.4, 3), round(-y0 / 25.4, 3), round((z0 + 10.2) / 25.4, 3), round((z1 + 10.2) / 25.4, 3), round(v), lay])
log('QA: %d kept solids listed in meta.qa.parts' % len(qa_parts))
by_layer = {}
for s, q, v, lay in keep:
    by_layer.setdefault(lay, []).append((s, q))
for lay in ('struct', 'drive', 'midtake', 'shooter', 'hood', 'guide'):
    far = [s for s, q in by_layer.get(lay, []) if q[1] > 0.05]
    if far:
        BRepTools.Write_s(compound(far), os.path.join(TMP, 'hlr_%s.brep' % lay))
        log('  layer %-8s kept %3d  far half %3d' % (lay, len(by_layer.get(lay, [])), len(far)))
cross = [(s, lay) for s, q, v, lay in keep if q[0] < -0.05 and q[1] > 0.05]
BRepTools.Write_s(compound([s for s, lay in cross]), os.path.join(TMP, 'sec.brep'))
json.dump({'layers': [lay for s, lay in cross]}, open(os.path.join(TMP, 'sec.json'), 'w'))
log('  crossing solids %d' % len(cross))

# ---------------------------------------------------------------- B. hidden-line removal per layer (one subprocess each)
HLR_SRC = r'''
import json, os, sys
if os.environ.get('OCP_PKG'):
    sys.path.insert(0, os.environ['OCP_PKG'])
from OCP.BRep import BRep_Builder
from OCP.BRepAdaptor import BRepAdaptor_Curve
from OCP.BRepTools import BRepTools
from OCP.GCPnts import GCPnts_QuasiUniformDeflection
from OCP.HLRAlgo import HLRAlgo_Projector
from OCP.HLRBRep import HLRBRep_Algo, HLRBRep_HLRToShape
from OCP.TopAbs import TopAbs_EDGE
from OCP.TopExp import TopExp_Explorer
from OCP.TopoDS import TopoDS, TopoDS_Shape
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt
tmp, lay = sys.argv[1], sys.argv[2]
shape = TopoDS_Shape()
if not BRepTools.Read_s(shape, os.path.join(tmp, 'hlr_%s.brep' % lay), BRep_Builder()):
    raise SystemExit(2)
algo = HLRBRep_Algo()
algo.Add(shape.Located(shape.Location()))
algo.Projector(HLRAlgo_Projector(gp_Ax2(gp_Pnt(0, 0, 0), gp_Dir(1, 0, 0), gp_Dir(0, 1, 0))))
algo.Update(); algo.Hide()
hs = HLRBRep_HLRToShape(algo)
def edges(comp):
    out = []
    if comp is None or comp.IsNull():
        return out
    ex = TopExp_Explorer(comp, TopAbs_EDGE)
    while ex.More():
        e = TopoDS.Edge(ex.Current()); ex.Next()
        try:
            dd = GCPnts_QuasiUniformDeflection(BRepAdaptor_Curve(e), 0.04)
            if not dd.IsDone():
                continue
            pts = []
            for i in range(1, dd.NbPoints() + 1):
                q = dd.Value(i)
                f, z = round(-q.X() / 25.4, 3), round((q.Y() + 10.2) / 25.4, 3)
                if not pts or abs(f - pts[-1][0]) + abs(z - pts[-1][1]) > 1e-6:
                    pts.append([f, z])
            if len(pts) >= 2:
                out.append([c for p in pts for c in p])
        except Exception:
            pass
    return out
json.dump({'vis': edges(hs.VCompound()), 'outl': edges(hs.OutLineVCompound())}, open(os.path.join(tmp, 'h_%s.json' % lay), 'w'))
'''

# ---------------------------------------------------------------- C. section of one crossing solid (one subprocess each)
SEC_SRC = r'''
import json, os, sys
if os.environ.get('OCP_PKG'):
    sys.path.insert(0, os.environ['OCP_PKG'])
from OCP.BRep import BRep_Builder
from OCP.BRepAdaptor import BRepAdaptor_Curve
from OCP.BRepAlgoAPI import BRepAlgoAPI_Section
from OCP.BRepTools import BRepTools
from OCP.GCPnts import GCPnts_QuasiUniformDeflection
from OCP.TopAbs import TopAbs_EDGE, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopoDS import TopoDS, TopoDS_Shape
from OCP.gp import gp_Dir, gp_Pln, gp_Pnt
tmp, i = sys.argv[1], int(sys.argv[2])
shape = TopoDS_Shape()
if not BRepTools.Read_s(shape, os.path.join(tmp, 'sec.brep'), BRep_Builder()):
    raise SystemExit(2)
new = shape.Located(shape.Location())
ex = TopExp_Explorer(new, TopAbs_SOLID)
k, solid = -1, None
while ex.More():
    k += 1
    if k == i:
        solid = TopoDS.Solid(ex.Current()); break
    ex.Next()
if solid is None:
    raise SystemExit(3)
op = BRepAlgoAPI_Section(solid, gp_Pln(gp_Pnt(0, 0, 0), gp_Dir(1, 0, 0)), False)
op.Build()
polys = []
if op.IsDone():
    ex = TopExp_Explorer(op.Shape(), TopAbs_EDGE)
    while ex.More():
        e = TopoDS.Edge(ex.Current()); ex.Next()
        try:
            dd = GCPnts_QuasiUniformDeflection(BRepAdaptor_Curve(e), 0.03)
            if not dd.IsDone():
                continue
            pts = []
            for j in range(1, dd.NbPoints() + 1):
                q = dd.Value(j)
                f, z = round(-q.Y() / 25.4, 3), round((q.Z() + 10.2) / 25.4, 3)
                if not pts or abs(f - pts[-1][0]) + abs(z - pts[-1][1]) > 1e-6:
                    pts.append([f, z])
            if len(pts) >= 2:
                polys.append([c for p in pts for c in p])
        except Exception:
            pass
json.dump(polys, open(os.path.join(tmp, 's_%d.json' % i), 'w'))
'''


def run_helper(src, name, args, tries=4):
    path = os.path.join(TMP, name)
    open(path, 'w').write(src)
    for t in range(tries):
        r = subprocess.run([sys.executable, path] + [str(a) for a in args], env=dict(os.environ))
        if r.returncode == 0:
            return True
        log('  %s%s failed (rc %d), retry' % (name, args, r.returncode))
    return False


for lay in ('struct', 'drive', 'midtake', 'shooter', 'hood', 'guide'):
    if os.path.exists(os.path.join(TMP, 'hlr_%s.brep' % lay)):
        t0 = time.time()
        ok = run_helper(HLR_SRC, 'hlr.py', [TMP, lay])
        h = json.load(open(os.path.join(TMP, 'h_%s.json' % lay))) if ok and os.path.exists(os.path.join(TMP, 'h_%s.json' % lay)) else {'vis': [], 'outl': []}
        log('HLR %-8s vis %5d outl %5d  (%.0f s)' % (lay, len(h['vis']), len(h['outl']), time.time() - t0))

for i in range(len(cross)):
    if not run_helper(SEC_SRC, 'sec.py', [TMP, i]):
        log('  section of solid %d failed' % i)
log('sections done:', len([f for f in os.listdir(TMP) if f.startswith('s_')]))

# ---------------------------------------------------------------- D. join + guide split
layers = {k: {'vis': [], 'outl': []} for k in ('struct', 'drive', 'midtake', 'shooter', 'hood')}


def is_rail(flat):
    n = len(flat) // 2
    idx = [n // 4, n // 2, (3 * n) // 4] if n >= 4 else [n // 2]
    for i in idx:
        f, z = flat[2 * i], flat[2 * i + 1]
        if not (3.6 <= math.hypot(f - SH_F, z - SH_Z) <= 4.3 and -100 <= math.degrees(math.atan2(z - SH_Z, f - SH_F)) <= -20):
            return False
    return True


for lay in ('struct', 'drive', 'midtake', 'shooter', 'hood', 'guide'):
    fn = os.path.join(TMP, 'h_%s.json' % lay)
    if not os.path.exists(fn):
        continue
    h = json.load(open(fn))
    if lay == 'guide':                       # rail arcs (r 3.6..4.3 in about the shaft, -100..-20 deg) turn with the hood
        layers['hood']['vis'] += [f for f in h['vis'] if is_rail(f)]
        layers['hood']['outl'] += [f for f in h['outl'] if is_rail(f)]
        layers['shooter']['vis'] += [f for f in h['vis'] if not is_rail(f)]
        layers['shooter']['outl'] += [f for f in h['outl'] if not is_rail(f)]
    else:
        layers[lay]['vis'] += h['vis']
        layers[lay]['outl'] += h['outl']

meta_layers = json.load(open(os.path.join(TMP, 'sec.json')))['layers']
sec = []
for i, lay in enumerate(meta_layers):
    fn = os.path.join(TMP, 's_%d.json' % i)
    if os.path.exists(fn):
        for fl in json.load(open(fn)):
            sec.append((lay, [(fl[j], fl[j + 1]) for j in range(0, len(fl), 2)]))


def join_loops(polys, tol=0.02):
    items = [(l, pts) for l, pts in polys if len(pts) >= 2]
    used = [False] * len(items)
    cell = {}

    def key(p):
        return (int(round(p[0] / tol)), int(round(p[1] / tol)))

    for i, (l, pts) in enumerate(items):
        for e in (pts[0], pts[-1]):
            cell.setdefault(key(e), []).append(i)
    loops = []
    for i in range(len(items)):
        if used[i]:
            continue
        used[i] = True
        l, pts = items[i]
        chain = list(pts)
        closed = False
        for _ in range(200000):
            end = chain[-1]
            if len(chain) > 2 and math.hypot(end[0] - chain[0][0], end[1] - chain[0][1]) < tol:
                closed = True
                break
            kx, ky = key(end)
            found, rev = -1, False
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for j in cell.get((kx + dx, ky + dy), ()):
                        if used[j]:
                            continue
                        a, b = items[j][1][0], items[j][1][-1]
                        if math.hypot(a[0] - end[0], a[1] - end[1]) < tol:
                            found, rev = j, False
                            break
                        if math.hypot(b[0] - end[0], b[1] - end[1]) < tol:
                            found, rev = j, True
                            break
                    if found >= 0:
                        break
                if found >= 0:
                    break
            if found < 0:
                break
            used[found] = True
            seg = items[found][1][::-1] if rev else items[found][1]
            chain.extend(seg[1:])
        loops.append({'l': l, 'pts': [[round(p[0], 3), round(p[1], 3)] for p in chain], 'closed': closed})
    return loops


loops = join_loops(sec)
log('section: %d edges -> %d loops (closed %d)' % (len(sec), len(loops), sum(1 for q in loops if q['closed'])))

# ---------------------------------------------------------------- E. simplify + write src/cad2d.js
TOL = 0.004          # in: max deviation of the simplified lines (0.1 mm)
FIXED = ('struct', 'drive', 'midtake', 'shooter')


def dp(pts, tol):
    n = len(pts)
    if n < 3:
        return pts
    keep = [False] * n
    keep[0] = keep[n - 1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        x1, y1 = pts[a]
        x2, y2 = pts[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy)
        best, bi = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            dist = math.hypot(px - x1, py - y1) if L < 1e-12 else abs(dx * (y1 - py) - (x1 - px) * dy) / L
            if dist > best:
                best, bi = dist, i
        if best > tol:
            keep[bi] = True
            stack.append((a, bi)); stack.append((bi, b))
    return [p for p, k in zip(pts, keep) if k]


def clean(pts, closed, tol):
    out = []
    for p in pts:
        q = (round(p[0], 3), round(p[1], 3))
        if not out or q != out[-1]:
            out.append(q)
    if closed and len(out) > 2 and out[0] == out[-1]:
        out.pop()
    if len(out) > 2:
        o2 = dp(out + ([out[0]] if closed else []), tol)
        if closed and len(o2) > 1 and o2[0] == o2[-1]:
            o2.pop()
        out = o2
    return out


def flat(pts):
    return [c for p in pts for c in p]


def plen(pts, closed):
    L = sum(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))
    return L + (math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) if closed and len(pts) > 2 else 0)


def area(pts):
    a = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return abs(a) / 2


out_layers = {}
for lay in ('struct', 'drive', 'midtake', 'shooter', 'hood'):
    L = layers[lay]
    res = {'vis': [], 'outl': []}
    for kind in ('vis', 'outl'):
        for fl in L[kind]:
            pts = clean([(fl[i], fl[i + 1]) for i in range(0, len(fl), 2)], False, TOL)
            if len(pts) >= 2 and plen(pts, False) >= 0.015:
                res[kind].append(flat(pts))
    out_layers[lay] = res

cut = {lay: {'closed': [], 'open': []} for lay in FIXED}
for lp in loops:
    lay = lp['l'] if lp['l'] in cut else 'shooter'
    cl = bool(lp['closed'])
    pts = clean([(q[0], q[1]) for q in lp['pts']], cl, TOL)
    if cl:
        if len(pts) >= 3 and area(pts) > 2e-4:
            cut[lay]['closed'].append(flat(pts))
    elif len(pts) >= 2 and plen(pts, False) >= 0.02:
        cut[lay]['open'].append(flat(pts))

obj = {'meta': {'source': os.path.basename(SRC) + ' (Master Assembly), cut plane x = 0, near half removed, seen from the right side',
                'units': 'inches: F = -y/25.4, z = (z+10.2)/25.4', 'tol': TOL,
                'qa': {'file': os.path.basename(SRC), 'solids': len(solids), 'kept': len(keep), 'parts': qa_parts}},
       'shaft': [SH_F, SH_Z], 'hoodAngle': HOOD_ANGLE, 'layers': out_layers, 'cut': cut}
js = ('// BIO_CAD2D: generated by tools/extract_cad2d.py from ' + os.path.basename(SRC) + '. Do not edit by hand.\n'
      '// Robot CAD cut at the mid-plane x = 0 (near half removed), seen from the right side. Flat point lists [F, z, ...] in inches.\n'
      '// layers: visible edges (vis) and silhouettes (outl) per layer; cut: closed / open section loops (hatched cut faces).\n'
      '// Layer hood = hood plates + hood rack gear + ball-guide rails: it turns about shaft with the Hood angle. The rest is fixed.\n'
      'const BIO_CAD2D = ' + json.dumps(obj, separators=(',', ':')) + ';\n'
      'if (typeof module !== "undefined") module.exports = BIO_CAD2D;\n')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(js)
ntot = sum(len(f) // 2 for L in out_layers.values() for f in L['vis'] + L['outl']) + sum(len(f) // 2 for c in cut.values() for f in c['closed'] + c['open'])
log('wrote %s (%.0f KB, %d points)' % (OUT, os.path.getsize(OUT) / 1024, ntot))
for lay in ('struct', 'drive', 'midtake', 'shooter', 'hood'):
    L = out_layers[lay]; C = cut.get(lay, {'closed': [], 'open': []})
    log('  %-8s vis %4d outl %4d | cut closed %3d open %3d' % (lay, len(L['vis']), len(L['outl']), len(C['closed']), len(C['open'])))
