# Ball guides to print: BIOBUZZ hood fix

> **SUPERSEDED - do not print these parts.** The robot CAD already has the printed Launch Ramp, which sets
> the POLLEN launch at 75.0 deg: the original ball guides work as they are. See `../CORRECTION.md`.
> The files in this folder belong to the withdrawn +13 deg hood-fix plan and are kept for reference only.

These two STEP files are the only parts to print for the +13° hood fix.
Each file holds one solid: the guide exactly as it is in `master2.step`
(the fixed CAD). Nothing else from the robot is in the files.

| File | Part | Volume | Size (mm) |
|---|---|---|---|
| `Left_Ball_Guide.step` | Left Ball Guide | 10,573.5 mm³ | 72.6 × 117.9 × 15.0 |
| `Right_Ball_Guide.step` | Right Ball Guide | 10,573.4 mm³ | 72.6 × 117.9 × 15.0 |

The two parts are mirror images (CAD plane x = 0).

## Print

- Units are mm. Each file is already in print position: the flat side
  is on the build plate (z = 0), the rail side is up, and the footprint
  is centred on the origin. Bed contact is 1,180 mm² on the flat side.
- Print 1 left and 1 right, in the same orientation, filament and
  settings as the old guides. The hook end and the two stepped screw
  holes are unchanged: Ø 4.0 mm at the flat face (2 mm deep), then
  Ø 7.9 mm up to the rail side. The rail is 13° (21.9 mm) longer.
- Check the part in the slicer before you print: it must lie flat on the
  plate. In `master2.step` coordinates the flat side is x = +26.0 mm on
  the left guide and x = -26.0 mm on the right guide.
- `parts_preview.png` shows the top view of both files after the turn
  (colour = height above the build plate).

## Checks (`parts_report.json`)

- Each file reads back as one solid with the product name in it, and the
  solid is valid (OCCT BRepCheck).
- Volume, surface area and bounding box equal the solid in
  `master2.step`; the common volume with that solid is the full volume
  (overlap 1.000000).
- Left and right are mirror images: the centre of mass differs by
  0.011 mm and the largest face-area difference is 0.03 mm².

## Rebuild

```
python export_print_parts.py
```

This reads `master2.step`, which is in the project root (two folders
above this one); the read takes 3 to 9 minutes. It writes both STEP
files, `parts_preview.png` and `parts_report.json`. It needs OCP
(OpenCASCADE Python bindings, for example `pip install cadquery-ocp`;
the script looks on the normal Python path first, then in
`%TEMP%/ocp_pkg`), plus `numpy` and `Pillow` (Pillow draws the preview).
