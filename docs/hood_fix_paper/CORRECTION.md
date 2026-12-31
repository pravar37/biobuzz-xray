# Correction: the Launch Ramp — the original CAD is the robot

**Status: this note supersedes `SUPERSEDED_Hood_Fix_Paper.html` / `.pdf` and the withdrawn +13° hood-fix plan in `withdrawn/` (the old `cad/`, `figures/` and `analysis/` folders moved there).**
Do not print the two ball guides. The CAD files are unchanged (`Master Assembly (1).before-hood-fix.step` is the robot).

## What was wrong

The first analysis modelled the POLLEN as leaving at the end of the ball-guide rails: 43.3° with the
original hood, 56.3° after the +13° hood turn. The CAD has one more printed part, the **Launch Ramp**.
It is a root-level solid in the STEP (`MANIFOLD_SOLID_BREP('Launch Ramp (print)',#139026)`), not inside the
"Shooter Asmb" product, so a part list made from product names did not show it.

| Launch Ramp (print) | Value |
|---|---|
| Position, robot frame | lat −1.024 … 1.024 in, F 1.98 … 6.40 in, z 8.35 … 11.77 in (same in both STEP files) |
| Volume | 46,091 mm³ |
| Groove (torus) | R 2.567 in, tube 1.398 in about (2.205, 12.685) → POLLEN centre at **2.563 in** from the shaft |
| Groove arc | straight below the shaft (−90°) to the exit face at −15° (plane through (6.003, 11.667)) |
| POLLEN exit | **F 4.681 in, z 12.028 in, 75.0° up** |

On the ramp the 72 mm drum ("Body2", r 1.417 in) presses the POLLEN 0.254 in (1.417 + 1.40 − 2.563).
The POLLEN clears the ball guides by 0.16 in, the hood plates by 0.25 in and the rack gear by 0.02 in
(STEP solid distances). In the old guide scoop (r 2.774 in) the 72 mm drum overlaps only 0.043 in:
the guides hold the POLLEN, the Launch Ramp drives it. The ball never reaches the hood lip or the rail ends,
so **the hood angle does not change the launch**: 43.3° or 56.3°, the POLLEN leaves at 75.0°.

## What the original CAD scores (calculated with the app model, not tested on a robot)

State 0 only (CELL A, audience side, up - CELL facing up). POLLEN 25 g (AndyMark: about 25 g),
grip 0.60, spin ratio −0.67 (topspin), Cd 0.50, 72 mm drum, Launch Ramp 75.0°.

| Robot centre from wall | RPM window | Best RPM | Clearance in the mouth |
|---|---|---|---|
| 7.4 in | 2,424 – 2,624 | 2,524 | 5.31 in |
| 8 in | 2,413 – 2,614 | 2,513 | 5.32 in |
| 10 in | 2,377 – 2,584 | 2,480 | 5.35 in |
| 12 in | 2,341 – 2,556 | 2,448 | 5.36 in |
| 15 in | 2,291 – 2,516 | 2,403 | 5.39 in |
| 18 in | 2,246 – 2,482 | 2,364 | 5.41 in |
| 20 in | 2,220 – 2,464 | 2,342 | 5.39 in |
| 22 in | 2,201 – 2,451 | 2,326 | 5.34 in |
| 25 in | 2,196 – 2,446 | 2,321 | 5.07 in |
| 26 in | 2,206 – 2,449 | 2,328 | 4.89 in |
| 28 in | 2,259 – 2,467 | 2,363 | 4.26 in |
| 30 in | 2,394 – 2,507 | 2,450 | 2.40 in |
| 31 in | 2,528 – 2,539 | 2,533 | 0.24 in |

- Scores from **7.4 to 31.1 in** (robot positions in a 0.05 in grid, from the back limit 7.39 in; the last
  window is at 31.08 in, 0.7 rpm wide, at 2,541 – 2,542 rpm). Clearance to the CELL edge 4.9 – 5.4 in up to
  26 in; 2.4 in at 30 in; 0.24 in at 31 in. From 27 in the POLLEN arcs high (apex 60 – 84 in) and drops into
  the CELL mouth from above.
- From 31.1 in no RPM scores. There the rising POLLEN passes along the mouth face and its sphere clips the
  lip corner on the way up (an earlier version of the app judged only the crossing point and reported scores
  up to 34.8 in; these long lobs are rim hits, not scores).
- One speed covers the near range: **2,430 rpm** scores at every distance from 7.4 to 30.3 in (common window
  2,427.6 – 2,444.9 rpm; 7.4 – 26 in: 2,423.5 – 2,444.9 rpm; 8 – 26 in: 2,413 – 2,444 rpm). In
  30.35 – 30.85 in 2,430 rpm misses: the single window moves up (30.5 in: 2,453 – 2,522 rpm; 30.6 in:
  2,466 – 2,525 rpm; 30.75 in: 2,488 – 2,530 rpm, best 2,509, 0.9 in clear; 31 in: 2,528 – 2,539 rpm, best
  2,533, 0.24 in clear) and the scoring range ends at 31.08 in.
- No RPM from 0 to 6,000 scores beyond 31.1 in.
- State 1 (after a TIP: far-side CELL B up, its mouth facing the far side, opening (91.22, 53.5) to
  (84.99, 66.04) in): no RPM scores from the audience side at any robot distance. The POLLEN falls along the
  mouth face at 64 – 69° below horizontal and clips the ridge edge; a clean drop over the ridge needs a
  descent of 70.8° or more (solver limit, `farSideNeedDeg()`). A what-if release steep enough does score the
  far side (85° from 10 in: 4,143 – 4,188 rpm, entry 83°, 2.6 in clear, rest in CELL B): the limit is the
  descent at the mouth, not the mouth itself. The TIP is a rock of 2 × 26.42° = 52.85° about the pivot
  (manual Fig 9-10: 30° rest tilt, field CAD tipDeg 60), not a 180° turn: the other CELL comes up at the
  far end of the pivot.

## What stays from the old paper, and what is withdrawn

- Right: a POLLEN that leaves at 43.3° (flat) cannot reach the CELL from any legal robot position or RPM.
  With the Launch Ramp that case does not happen on the robot.
- Withdrawn: the +13° hood fix as a requirement, the set of rpm tables at 56.3°, the "reprint the two ball
  guides" step, and the 70 g ball mass. The old paper used a 70 g estimate; the ball is about 25 g.
  The 56.3° rail launch at 12 in needs 3,919 – 4,664 rpm with 25 g (best 4,292), not 3,582 – 4,120 rpm.
- Withdrawn: the claim that robots at 27 in and farther cannot score. With the Launch Ramp the ball drops
  into the CELL mouth from above up to 31 in (see above; the earlier note said 27 – 34.8 in, but the long
  lobs from 31.1 in clip the lip corner on the way up).
- Withdrawn: all earlier "state 1" (tipped HIVE) numbers. The TIP is not a 180° turn: the HIVE rocks
  52.85° about the pivot and the other CELL comes up at the far end, facing the far side. From the audience
  side no shot scores into that far-side mouth (see above), so there is no state 1 RPM table.
- Hood turn (optional): the hood still turns on the rack gear; it changes the drawing only, the launch stays at
  75.0°. The Hood Lock sits in a rack tooth gap at 43.3° with 0.45 mm (0.018 in) clearance. The rack teeth
  are 6° apart toward larger hood angles (clear again at +6°, +12°, +18° and +24°); between the gaps the lock
  overlaps the teeth by 0.45 mm³ at 1° and 8 – 15 mm³ at 2 – 4°, and turning the hood below 43.3° overlaps at
  once. **Take the Hood Lock out before turning the hood.**

## App

`biobuzz-xray/` now uses the original CAD: the cut-in-half drawing is extracted from
`Master Assembly (1).before-hood-fix.step` (original hood at 43.3°, original ball guides, Launch Ramp and
Hood Lock in the shooter layer), the launcher model is the Launch Ramp (r 2.563 in, drum 1.417 in, arc
−90° … −15°, exit (4.681, 12.028) in, 75.0°), and the ball is 25 g. `node test/model.test.js` runs the
checks, including a QA part list of all 113 solids larger than 2,500 mm³ (with the Launch Ramp and the
Hood Lock in it), so a root-level part cannot drop out unseen again. A second set of checks compares the
animated shot (`simulateShot`) with the solver shot (`evalShot`) at every robot position; a third checks the
solver's RPM windows against a 1 rpm scan on a 0.5 in grid (7.4 … 34.9 in and 36 … 44.4 in), so the drawing,
the RPM windows and the score map cannot disagree again.

Rebuild: `python tools/extract_cad2d.py` (original STEP → `src/cad2d.js`, about 7 minutes), `node build.js`,
`node test/model.test.js`.
