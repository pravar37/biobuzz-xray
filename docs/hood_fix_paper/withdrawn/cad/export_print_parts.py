#!/usr/bin/env python3
"""Export the two parts that must be reprinted for the BIOBUZZ hood fix
(Left Ball Guide, Right Ball Guide) from master2.step as standalone,
print-ready STEP files.

Output (written next to this script):
  Left_Ball_Guide.step    one solid, print-ready
  Right_Ball_Guide.step   one solid, print-ready
  parts_preview.png       top view of both files, colour = height
  parts_report.json       numbers from the checks below

Print pose: each part is turned so that its flat side lies on the build
plate z = 0, rail side up, and the footprint is centred on the origin.
The flat side is the outer plane of the guide: x = +26.0 mm on the left
guide and x = -26.0 mm on the right guide (the two are mirror images in
the CAD). Units are millimetres. Only a rigid turn and shift are applied:
size and shape are exactly those of the solid in master2.step.

Checks done after writing: each file reads back as exactly one solid; the
solid is valid (OCCT BRepCheck); volume, surface area and bounding box
match the source solid; the common volume with the source solid equals
the full volume; the left and right guides are mirror images.

Needs OCP (OpenCASCADE Python bindings, pip package "cadquery-ocp").
The script looks on sys.path first, then in %TEMP%/ocp_pkg.
"""
import contextlib
import hashlib
import io
import json
import math
import os
import sys
import tempfile
import time
from pathlib import Path

try:
    import OCP  # noqa: F401
except ImportError:
    sys.path.insert(0, os.path.join(tempfile.gettempdir(), 'ocp_pkg'))

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from OCP.BRep import BRep_Tool
from OCP.BRepAlgoAPI import BRepAlgoAPI_Common
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.Bnd import Bnd_Box
from OCP.GProp import GProp_GProps
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPCAFControl import STEPCAFControl_Reader, STEPCAFControl_Writer
from OCP.STEPControl import STEPControl_AsIs, STEPControl_Reader
from OCP.TCollection import TCollection_ExtendedString
from OCP.TDataStd import TDataStd_Name
from OCP.TDF import TDF_ChildIterator
from OCP.TDocStd import TDocStd_Document
from OCP.TopAbs import TopAbs_FACE, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ShapeTool
from OCP.gp import gp_Ax1, gp_Ax2, gp_Dir, gp_Pnt, gp_Trsf, gp_Vec

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SRC = ROOT / 'master2.step'

# The new guides in master2.step: 10,573.4 mm3, |x| 11.7..26.0, y -144..-26, z 186..259 mm
VOL_NOMINAL = 10573.4
OUT = {
    'Left': HERE / 'Left_Ball_Guide.step',
    'Right': HERE / 'Right_Ball_Guide.step',
}
PRINT_NAME = {'Left': 'Left Ball Guide', 'Right': 'Right Ball Guide'}


# ----------------------------------------------------------------- helpers
def bbox(shape):
    b = Bnd_Box()
    BRepBndLib.AddOptimal_s(shape, b, False, False)
    p0, p1 = b.CornerMin(), b.CornerMax()
    return (p0.X(), p1.X(), p0.Y(), p1.Y(), p0.Z(), p1.Z())


def volume(shape):
    g = GProp_GProps()
    BRepGProp.VolumeProperties_s(shape, g)
    return g.Mass()


def area(shape):
    g = GProp_GProps()
    BRepGProp.SurfaceProperties_s(shape, g)
    return g.Mass()


def solids_of(shape):
    out = []
    ex = TopExp_Explorer(shape, TopAbs_SOLID)
    while ex.More():
        out.append(TopoDS.Solid(ex.Current()))
        ex.Next()
    return out


def label_name(lab):
    a = TDataStd_Name()
    if lab.FindAttribute(TDataStd_Name.GetID_s(), a):
        return a.Get().ToExtString()
    return ''


def md5(path):
    h = hashlib.md5()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def centre_of_mass(shape):
    g = GProp_GProps()
    BRepGProp.VolumeProperties_s(shape, g)
    c = g.CentreOfMass()
    return (c.X(), c.Y(), c.Z())


def face_areas(shape):
    out = []
    ex = TopExp_Explorer(shape, TopAbs_FACE)
    while ex.More():
        f = TopoDS.Face(ex.Current())
        ex.Next()
        g = GProp_GProps()
        BRepGProp.SurfaceProperties_s(f, g)
        out.append(g.Mass())
    return sorted(out)


def common_volume(a, b):
    op = BRepAlgoAPI_Common(a, b)
    op.Build()
    if not op.IsDone():
        return None
    return volume(op.Shape())


def centre_xy(shape):
    """Shift so that the bounding box is centred on x = y = 0 and zmin = 0."""
    q = bbox(shape)
    tr = gp_Trsf()
    tr.SetTranslation(gp_Vec(-0.5 * (q[0] + q[1]), -0.5 * (q[2] + q[3]), -q[4]))
    return solids_of(BRepBuilderAPI_Transform(shape, tr, True).Shape())[0]


def print_pose(shape, side):
    """Turn the guide so its flat side is on z = 0, rail side up.

    Left  guide: flat side at x = +26.0; turn (x, y, z) -> (z, y, -x),  then z_new = xmax - x.
    Right guide: flat side at x = -26.0; turn (x, y, z) -> (-z, y, x), then z_new = x - xmin.
    Both are proper rotations. The footprint is then centred on x = y = 0.
    """
    q = bbox(shape)
    rot = gp_Trsf()
    ang = math.pi / 2 if side == 'Left' else -math.pi / 2
    rot.SetRotation(gp_Ax1(gp_Pnt(0, 0, 0), gp_Dir(0, 1, 0)), ang)
    s1 = solids_of(BRepBuilderAPI_Transform(shape, rot, True).Shape())[0]
    tr = gp_Trsf()
    tr.SetTranslation(gp_Vec(0, 0, q[1] if side == 'Left' else -q[0]))
    s2 = solids_of(BRepBuilderAPI_Transform(s1, tr, True).Shape())[0]
    return centre_xy(s2)


def mirror_x(shape):
    """Mirror about the CAD plane x = 0."""
    tr = gp_Trsf()
    tr.SetMirror(gp_Ax2(gp_Pnt(0, 0, 0), gp_Dir(1, 0, 0)))
    return solids_of(BRepBuilderAPI_Transform(shape, tr, True).Shape())[0]


# ----------------------------------------------------------------- reading
def find_guides(src):
    t0 = time.time()
    doc = TDocStd_Document(TCollection_ExtendedString('MDTV-XCAF'))
    rd = STEPCAFControl_Reader()
    rd.SetNameMode(True)
    rd.SetColorMode(False)
    rd.SetLayerMode(False)
    rd.SetPropsMode(False)
    if rd.ReadFile(str(src)) != IFSelect_RetDone:
        raise RuntimeError('cannot read ' + str(src))
    if not rd.Transfer(doc):
        raise RuntimeError('cannot transfer ' + str(src))
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    it = TDF_ChildIterator(st.BaseLabel(), True)
    found = []
    seen_shooter = 0
    while it.More():
        lab = it.Value()
        it.Next()
        if not XCAFDoc_ShapeTool.IsFree_s(lab) or label_name(lab) != 'Shooter Asmb <1>':
            continue
        seen_shooter += 1
        sh = XCAFDoc_ShapeTool.GetShape_s(lab)
        for s in solids_of(sh):
            v = volume(s)
            q = bbox(s)
            if (abs(v - VOL_NOMINAL) < 50 and q[0] > -30 and q[1] < 30
                    and -150 < q[2] < -15 and 180 < q[4] < 270):
                found.append((s, q, v))
    if seen_shooter != 1:
        raise RuntimeError('expected one "Shooter Asmb <1>" label, got %d' % seen_shooter)
    if len(found) != 2:
        raise RuntimeError('expected 2 ball guides, got %d' % len(found))
    out = {}
    for s, q, v in found:
        side = 'Left' if q[0] >= 0 else 'Right'
        if side in out:
            raise RuntimeError('two guides on the %s side' % side)
        out[side] = (s, q, v)
    print('read %s: 2 guides from "Shooter Asmb <1>" in %.0f s' % (src.name, time.time() - t0))
    return out


# ----------------------------------------------------------------- writing
def write_step(shape, name, path):
    doc = TDocStd_Document(TCollection_ExtendedString('MDTV-XCAF'))
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    lab = st.AddShape(shape, False)
    TDataStd_Name.Set_s(lab, TCollection_ExtendedString(name))
    wr = STEPCAFControl_Writer()
    wr.SetNameMode(True)
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        ok = wr.Transfer(doc, STEPControl_AsIs)
        st_w = wr.Write(str(path))
    if not ok or st_w != IFSelect_RetDone:
        raise RuntimeError('STEP write failed for ' + str(path))


def read_step(path):
    rd = STEPControl_Reader()
    if rd.ReadFile(str(path)) != IFSelect_RetDone:
        raise RuntimeError('cannot read back ' + str(path))
    n = rd.TransferRoots()
    if n < 1:
        raise RuntimeError('no root in ' + str(path))
    return rd.OneShape()


# ----------------------------------------------------------------- preview
INK = (17, 24, 39)
MUTED = (71, 85, 105)
FAINT = (241, 243, 246)
LINE = (203, 213, 225)
WHITE = (255, 255, 255)
FONT_DIR = 'C:/Windows/Fonts/'


def font(size, bold=False):
    fn = FONT_DIR + ('arialbd.ttf' if bold else 'arial.ttf')
    try:
        return ImageFont.truetype(fn, size)
    except OSError:
        return ImageFont.load_default()


def triangles(solid, deflect=0.15):
    BRepMesh_IncrementalMesh(solid, deflect, False, 0.3, True)
    tris = []
    ex = TopExp_Explorer(solid, TopAbs_FACE)
    while ex.More():
        f = TopoDS.Face(ex.Current())
        ex.Next()
        loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(f, loc)
        if tri is None or tri.NbTriangles() == 0:
            continue
        trsf = loc.Transformation()
        nodes = []
        for i in range(1, tri.NbNodes() + 1):
            p = tri.Node(i)
            if not loc.IsIdentity():
                p = p.Transformed(trsf)
            nodes.append((p.X(), p.Y(), p.Z()))
        for i in range(1, tri.NbTriangles() + 1):
            a, b, c = tri.Triangle(i).Get()
            tris.append((nodes[a - 1], nodes[b - 1], nodes[c - 1]))
    return tris


def height_map(tris, x0, x1, y0, y1, w, h, ss):
    """Z-buffer top view. Picture x = world y, picture y = world x (part
    turned 90 deg to fit the panel); colour value = world z."""
    W, H = w * ss, h * ss
    zb = np.full((H, W), -1e9, dtype=np.float32)
    sx = (W - 3) / (y1 - y0)
    sy = (H - 3) / (x1 - x0)
    for p, q, r in tris:
        px = [(p[1] - y0) * sx + 1.5, (q[1] - y0) * sx + 1.5, (r[1] - y0) * sx + 1.5]
        py = [(p[0] - x0) * sy + 1.5, (q[0] - x0) * sy + 1.5, (r[0] - x0) * sy + 1.5]
        pz = (p[2], q[2], r[2])
        ix0 = max(0, int(math.floor(min(px))))
        ix1 = min(W - 1, int(math.ceil(max(px))))
        iy0 = max(0, int(math.floor(min(py))))
        iy1 = min(H - 1, int(math.ceil(max(py))))
        if ix1 < ix0 or iy1 < iy0:
            continue
        den = (py[1] - py[2]) * (px[0] - px[2]) + (px[2] - px[1]) * (py[0] - py[2])
        if abs(den) < 1e-12:
            continue
        gx = np.arange(ix0, ix1 + 1, dtype=np.float32)[None, :]
        gy = np.arange(iy0, iy1 + 1, dtype=np.float32)[:, None]
        w0 = ((py[1] - py[2]) * (gx - px[2]) + (px[2] - px[1]) * (gy - py[2])) / den
        w1 = ((py[2] - py[0]) * (gx - px[2]) + (px[0] - px[2]) * (gy - py[2])) / den
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not inside.any():
            continue
        z = w0 * pz[0] + w1 * pz[1] + w2 * pz[2]
        sub = zb[iy0:iy1 + 1, ix0:ix1 + 1]
        upd = inside & (z > sub)
        sub[upd] = z[upd]
    return zb


def height_colour(z, zmax):
    t = np.clip(z / max(zmax, 1e-9), 0.0, 1.0)
    c0 = np.array([222, 234, 246], dtype=np.float32)   # low: pale blue
    c1 = np.array([96, 165, 250], dtype=np.float32)    # middle: blue
    c2 = np.array([23, 37, 84], dtype=np.float32)      # high: navy
    out = np.zeros(t.shape + (3,), dtype=np.float32)
    lo = t < 0.5
    u = np.where(lo, t * 2.0, (t - 0.5) * 2.0)[..., None]
    out = np.where(lo[..., None], c0 + (c1 - c0) * u, c1 + (c2 - c1) * u)
    return out.astype(np.uint8)


def render_preview(items, out_path, src_md5, zmax, bed_area):
    ss = 2
    W, H = 1500, 760
    img = Image.new('RGB', (W * ss, H * ss), (252, 252, 250))
    d = ImageDraw.Draw(img)

    def T(x, y, s, size, bold=False, fill=INK, anchor='la'):
        d.text((x * ss, y * ss), s, font=font(size * ss, bold), fill=fill, anchor=anchor)

    T(44, 26, 'BIOBUZZ hood fix: the two parts to print', 28, True)
    T(44, 68, 'One solid per STEP file, taken from master2.step. Each part lies on its flat side on the build plate (z = 0), '
              'rail side up.', 13.5, False, MUTED)
    T(44, 88, 'Top view; colour = height above the build plate. The left and right guides are mirror images.',
      13.5, False, MUTED)

    zmax_r = round(zmax, 1)
    for k, (side, solid, q, vol_mm3, nfaces) in enumerate(items):
        lx = 40 + k * 722
        top = 120
        d.rounded_rectangle([lx * ss, top * ss, (lx + 698) * ss, (top + 600) * ss], radius=10 * ss,
                            fill=WHITE, outline=LINE, width=1 * ss)
        T(lx + 18, top + 14, PRINT_NAME[side], 22, True)
        badge = 'PRINT 1x'
        bw = d.textlength(badge, font=font(12 * ss, True)) / ss
        d.rounded_rectangle([(lx + 698 - 18 - bw - 18) * ss, (top + 16) * ss, (lx + 698 - 18) * ss, (top + 38) * ss],
                            radius=9 * ss, fill=(22, 101, 52))
        T(lx + 698 - 18 - bw / 2 - 9, top + 21, badge, 12, True, WHITE)
        x_ext = q[3] - q[2]   # CAD y extent -> picture width
        y_ext = q[1] - q[0]   # CAD z extent -> picture height
        T(lx + 18, top + 46, '%s  ·  %.1f mm³  ·  %.1f × %.1f × %.1f mm  ·  %d faces'
          % (OUT[side].name, vol_mm3, x_ext, y_ext, q[5] - q[4], nfaces), 12.5, False, MUTED)
        map_w, map_h = 662, 400
        s = min(map_w / x_ext, map_h / y_ext)
        pw, ph = int(round(x_ext * s)), int(round(y_ext * s))
        tris = triangles(solid)
        zb = height_map(tris, q[0], q[1], q[2], q[3], pw, ph, ss)
        rgb = np.full((ph * ss, pw * ss, 3), 255, dtype=np.uint8)
        mask = zb > -1e8
        rgb[mask] = height_colour(zb[mask], zmax)
        px0 = lx + (698 - pw) // 2
        py0 = top + 82 + (map_h - ph) // 2
        img.paste(Image.fromarray(rgb, 'RGB'), (px0 * ss, py0 * ss))
        d.rectangle([px0 * ss, py0 * ss, (px0 + pw) * ss, (py0 + ph) * ss], outline=LINE, width=1 * ss)
        # small dimension marks
        T(px0 + pw // 2, py0 + ph + 8, '%.1f mm  (CAD y)' % x_ext, 11.5, False, MUTED, anchor='ma')
        T(lx + 18, top + 520, 'Height: %.1f mm. Flat side on the bed (contact %.0f mm²); rail side up.' % (q[5] - q[4], bed_area),
          12.5, False, INK)
        T(lx + 18, top + 542, 'Two stepped screw holes: Ø 4.0 mm at the flat face, Ø 7.9 mm above (same as the old guide).',
          12.5, False, MUTED)

    # legend in the free top-right corner
    lg_x, lg_y, lg_w, lg_h = 1130, 34, 300, 14
    grad = np.zeros((lg_h * ss, lg_w * ss, 3), dtype=np.uint8)
    for c in range(lg_w * ss):
        grad[:, c] = height_colour(np.array([zmax * c / (lg_w * ss - 1)]), zmax)[0]
    img.paste(Image.fromarray(grad, 'RGB'), (lg_x * ss, lg_y * ss))
    d.rectangle([lg_x * ss, lg_y * ss, (lg_x + lg_w) * ss, (lg_y + lg_h) * ss], outline=LINE, width=1 * ss)
    T(lg_x + lg_w, lg_y - 21, 'colour = height above build plate (mm)', 12, False, MUTED, anchor='ra')
    T(lg_x, lg_y + lg_h + 5, '0 (bed)', 11.5, False, MUTED)
    T(lg_x + lg_w, lg_y + lg_h + 5, '%s (top)' % ('%.1f' % zmax), 11.5, False, MUTED, anchor='ra')
    T(44, 728, 'Source: master2.step (md5 %s).  Rebuild: python export_print_parts.py' % src_md5, 11.5, False, MUTED)

    out = img.resize((W, H), Image.LANCZOS)
    out.save(out_path)


# ----------------------------------------------------------------- main
def main():
    t0 = time.time()
    if not SRC.exists():
        raise SystemExit('missing ' + str(SRC))
    src_md5 = md5(SRC)
    guides = find_guides(SRC)

    report = {'source': 'master2.step', 'source_md5': src_md5,
              'source_size_bytes': SRC.stat().st_size, 'units': 'mm', 'parts': {}}
    print_pose_solids = {}
    src_pose = {}

    for side in ('Left', 'Right'):
        s_src, q_src, v_src = guides[side]
        a_src = area(s_src)
        nf_src = 0
        ex = TopExp_Explorer(s_src, TopAbs_FACE)
        while ex.More():
            nf_src += 1
            ex.Next()
        valid_src = BRepCheck_Analyzer(s_src).IsValid()
        s_pr = print_pose(s_src, side)
        q_pr = bbox(s_pr)
        v_pr = volume(s_pr)
        a_pr = area(s_pr)
        # faces lying on the build plate (z = 0 .. 0.01 mm)
        ex = TopExp_Explorer(s_pr, TopAbs_FACE)
        bed = 0.0
        while ex.More():
            f = TopoDS.Face(ex.Current())
            ex.Next()
            qf = bbox(f)
            if qf[5] < 0.01:
                g = GProp_GProps()
                BRepGProp.SurfaceProperties_s(f, g)
                bed += g.Mass()
        write_step(s_pr, PRINT_NAME[side], OUT[side])

        # read back
        sh = read_step(OUT[side])
        sols = solids_of(sh)
        raw = OUT[side].read_bytes()
        txt = raw.decode('latin1', 'replace')
        pr = {'name': PRINT_NAME[side], 'file': OUT[side].name, 'file_bytes': len(raw),
              'file_md5': hashlib.md5(raw).hexdigest(),
              'product_name_in_file': (PRINT_NAME[side] in txt) and ("PRODUCT('" + PRINT_NAME[side] + "'") in txt,
              'solids_in_file': len(sols), 'valid': bool(BRepCheck_Analyzer(sols[0]).IsValid()) if len(sols) == 1 else False}
        s_re = sols[0]
        pr['source_cad_bbox_mm'] = [round(v, 3) for v in q_src]
        pr['source_volume_mm3'] = round(v_src, 2)
        pr['source_area_mm2'] = round(a_src, 1)
        pr['source_faces'] = nf_src
        pr['source_valid'] = bool(valid_src)
        pr['print_bbox_mm'] = [round(v, 3) for v in q_pr]
        pr['print_xyz_extent_mm'] = [round(q_pr[1] - q_pr[0], 2), round(q_pr[3] - q_pr[2], 2), round(q_pr[5] - q_pr[4], 2)]
        pr['bed_contact_area_mm2'] = round(bed, 1)
        pr['file_bbox_mm'] = [round(v, 3) for v in bbox(s_re)]
        pr['file_volume_mm3'] = round(volume(s_re), 2)
        pr['file_area_mm2'] = round(area(s_re), 1)
        cv = common_volume(s_re, s_pr)
        pr['common_volume_with_source_mm3'] = round(cv, 2) if cv is not None else None
        pr['overlap_with_source'] = round(cv / v_pr, 6) if cv is not None else None
        report['parts'][side] = pr
        print_pose_solids[side] = s_re
        src_pose[side] = s_pr
        print('%s: source vol %.1f  bbox CAD %s' % (side, v_src, [round(v, 2) for v in q_src]))
        print('      print bbox %s  extent %s  bed contact %.0f mm2' % (pr['print_bbox_mm'], pr['print_xyz_extent_mm'], bed))
        print('      file: %d solids, valid %s, vol %.1f, overlap with source %s, bytes %d'
              % (pr['solids_in_file'], pr['valid'], pr['file_volume_mm3'], pr['overlap_with_source'], len(raw)))

    # mirror check in CAD coordinates: mirror the left source solid about x = 0 and compare it with the right source
    # solid. A boolean common of two coincident mirrored solids is unreliable in OCCT, so compare mass properties,
    # centre of mass and the multiset of face areas instead.
    m = mirror_x(guides['Left'][0])
    vl, vr = guides['Left'][2], guides['Right'][2]
    dcom = [abs(a - b) for a, b in zip(centre_of_mass(m), centre_of_mass(guides['Right'][0]))]
    fa_m = face_areas(m)
    fa_r = face_areas(guides['Right'][0])
    dfa = max(abs(a - b) for a, b in zip(fa_m, fa_r)) if len(fa_m) == len(fa_r) else None
    mirror_ok = (max(dcom) < 0.05 and dfa is not None and dfa < 0.5 and abs(vl - vr) < 1.0
                 and abs(area(m) - area(guides['Right'][0])) < 0.5)
    report['mirror_check_cad'] = {'plane': 'x = 0', 'is_mirror_pair': bool(mirror_ok),
                                  'max_centre_of_mass_diff_mm': round(max(dcom), 4),
                                  'max_face_area_diff_mm2': round(dfa, 2) if dfa is not None else None,
                                  'faces_mirror_left': len(fa_m), 'faces_right': len(fa_r),
                                  'volume_left_mm3': round(vl, 2), 'volume_right_mm3': round(vr, 2)}
    print('mirror check (CAD, plane x=0): centre-of-mass diff %.4f mm, max face-area diff %s mm2, mirror pair %s'
          % (max(dcom), report['mirror_check_cad']['max_face_area_diff_mm2'], mirror_ok))

    # preview
    zmax = max(report['parts'][s]['file_bbox_mm'][5] for s in ('Left', 'Right'))
    bed_area = report['parts']['Left']['bed_contact_area_mm2']
    items = []
    for side in ('Left', 'Right'):
        items.append((side, print_pose_solids[side], report['parts'][side]['file_bbox_mm'],
                      report['parts'][side]['file_volume_mm3'], report['parts'][side]['source_faces']))
    render_preview(items, HERE / 'parts_preview.png', src_md5, zmax, bed_area)

    # verdicts
    ok = True
    for side in ('Left', 'Right'):
        pr = report['parts'][side]
        good = (pr['solids_in_file'] == 1 and pr['valid'] and pr['source_valid']
                and pr['product_name_in_file']
                and abs(pr['file_volume_mm3'] - pr['source_volume_mm3']) < 0.05
                and abs(pr['file_area_mm2'] - pr['source_area_mm2']) < 0.05
                and abs(pr['file_bbox_mm'][4]) < 0.005
                and pr['overlap_with_source'] is not None and pr['overlap_with_source'] > 0.99999)
        pr['checks_passed'] = bool(good)
        ok = ok and good
    report['all_checks_passed'] = bool(ok and mirror_ok)
    (HERE / 'parts_report.json').write_text(json.dumps(report, indent=1) + '\n', encoding='utf-8')
    print('preview: parts_preview.png; report: parts_report.json; all checks passed: %s; %.0f s' % (ok, time.time() - t0))
    if not ok:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
