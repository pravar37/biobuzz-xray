# BIOBUZZ X-Ray Shooter Lab

**Live app: https://pravar37.github.io/biobuzz-xray/**

A side-view model of the BIOBUZZ robot, built from the original robot CAD
(`Master Assembly (1).before-hood-fix.step`): the Launch Ramp, the 72 mm drum, the POLLEN
(2.8 in, 25 g) and the HIVE. One page, no install, works offline.

## What the app does

- **Shot model:** releases the POLLEN at the Launch Ramp exit face (F 4.681 in, z 12.028 in,
  75.0° up), flies it with gravity, drag and spin (RK4, 3 ms steps) and tests the swept ball
  against the open CELL mouth of the HIVE.
- **Solver:** for the robot distance you pick (7.39 ... 44.47 in from the wall) it finds every
  RPM window that scores, marks the best RPM, and draws clearance against RPM. "Use this RPM"
  sets the flywheel.
- **Robot drawing:** the CAD cut in half at the centre plane (structure, drive, midtake,
  shooter and hood layers). The Launch Ramp is fixed; the Hood angle slider turns the hood
  plates, rack gear and rail ends (drawing only: the launch stays at 75.0°).
- **Up close:** slow-motion animation of one POLLEN: floor, Ramp Plate, chute under the
  Simba's Wheel rollers, ball-guide hook, under the drum, round the Launch Ramp groove, out at 75°.
- **Distance table:** RPM window for each robot distance.
- **HIVE TIP:** when the 8th POLLEN lands in the open CELL, the TIP scores 20 points, the open CELL resets
  (it is empty again) and a confetti burst plays over the side view. The HIVE does not move: the audience-side
  CELL A stays open, so the solver, chart and distance table stay valid after a TIP.

## What the numbers mean (read this before you use them)

- **From the CAD** (measured from the STEP file, no physics guesses): the Launch Ramp
  geometry and position, the ramp groove radius 2.563 in about the shaft (2.205, 12.691), the arc
  -90° ... -15°, the exit point and the 75.0° launch angle, the 72 mm drum, the 0.254 in squeeze,
  the robot distance limits, and the Hood Lock / rack overlap volumes.
- **From the model (estimates):** every RPM number, every "scores at X in" line and every
  clearance value. They depend on values that are not measured on the real robot yet:
  ball grip 0.60, drag (Cd 0.50), spin ratio -0.67, ball mass 25 g. A 10 % change in grip moves
  every RPM by about 10 %. Use the table as a starting point, then set the real RPM on the robot
  (start at 12 in from the wall, 2,400 rpm, change by 50 rpm).
- Default shot (25 g, state 0): scores from 7.4 to 31.1 in; 2,430 rpm covers 7.4 ... 30.3 in.
  The model also has a tipped state 1 (far-side CELL B up): no RPM scores from the audience side there.
  The app does not animate the TIP, so it always stays in state 0.

Details, corrections and what was withdrawn: `docs/hood_fix_paper/CORRECTION.md`.

## Files

- `index.html` - the built app (one file, used by GitHub Pages)
- `src/` - `page.html` (layout and style), `data.js` (CAD constants), `model.js` (geometry,
  physics, solver), `ui.js` (drawing), `cad2d.js` (CAD drawing data extracted from the STEP file)
- `test/model.test.js` - 196 checks (`node test/model.test.js`)
- `tools/extract_cad2d.py` - rebuilds `src/cad2d.js` from the original STEP file (about 7 minutes;
  needs Python 3 with OCP (OpenCASCADE) and PIL; if OCP is not importable directly, set the
  environment variable `OCP_PKG` to the folder that holds the OCP package)
- `build.js` - `node build.js` writes `index.html`
- `docs/hood_fix_paper/` - `CORRECTION.md` (current), `SUPERSEDED_Hood_Fix_Paper.html` / `.pdf`
  (withdrawn old paper), `withdrawn/` (old analysis, old ball-guide CAD, figures)

Not in this repo (too big for GitHub): the CAD files `Master Assembly (1).before-hood-fix.step`
and `master2.step` (63 MB each), `BIOBUZZ_Hood_Fix_Package.zip` (correction note + original CAD),
the FIRST manual and the Java book PDF, and the downloaded copy of the auto simulator. The app
already contains the extracted CAD drawing. The top-down auto simulator is a separate repo:
https://github.com/genfire209/biobuzz-auto-simulator

## Rebuild and test

```
node build.js             # writes index.html
node test/model.test.js   # 196 checks
python tools/extract_cad2d.py "path/to/Master Assembly (1).before-hood-fix.step"   # only if the CAD drawing changes
```

## Publish an update

The live site is `index.html` from branch `main`, folder `/`. Edit `src/`, run `node build.js` and
`node test/model.test.js`, then commit and push. GitHub Pages rebuilds the site in about a minute.
