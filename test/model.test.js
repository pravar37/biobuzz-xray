// QA for the BIOBUZZ X-Ray Shooter Lab model. Run: node test/model.test.js
const D = require('../src/data.js');
const M = require('../src/model.js');
const { MANUAL, CAD, DEFAULTS, INCH_M, D2R, R2D, G0 } = D;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
let bad = 0, passed = 0;
const ok = (name, cond, detail) => { if (cond) { passed++; console.log('ok   ' + name); } else { bad++; console.log('BAD  ' + name + (detail !== undefined ? '  | ' + JSON.stringify(detail) : '')); } };
const P = (over = {}) => ({ ...DEFAULTS, ...over });
// The robot is the ORIGINAL CAD: the POLLEN leaves at the Launch Ramp exit face (75.0 deg, F 4.681, z 12.028) for every
// hood setting.  FLAT, STEEP and atAngle below are WHAT-IF launchers only (no Launch Ramp: the POLLEN leaves the
// ball-guide scoop); they keep the flight model and the solver tested on a flat and on a steep release.
const onGuide = (angleDeg) => { const th = (angleDeg - 90) * D2R, r = CAD.shooter.guideR; return [CAD.shooter.flywheelPos[0] + r * Math.cos(th), CAD.shooter.flywheelPos[1] + r * Math.sin(th)]; };
// What-if flat: original hood (lip -46.7 deg), no Launch Ramp -> the POLLEN leaves the guide scoop at 43.3 deg.
const OLD_PT = onGuide(43.3);
const FLAT = { launchForward: OLD_PT[0], launchHeight: OLD_PT[1], launchAngle: 43.3 };
// What-if steep: turned hood (+13 deg, lip -33.7 deg), no Launch Ramp -> release at 56.35 deg.
const STEEP = { launchForward: onGuide(56.35)[0], launchHeight: onGuide(56.35)[1], launchAngle: 56.35 };
// What-if release at hood angle a on the guide scoop: lip = a - 90 deg.
const atAngle = (base, a) => { const e = onGuide(a); return { ...base, launchForward: e[0], launchHeight: e[1], launchAngle: a }; };

// ---------- 1. HIVE geometry against the manual ----------
{
  const g = M.hiveGeometry();
  ok('HIVE: pivot to opening face = gap/2 + cell depth = 21.46 in', near(g.rOuter, 21.46, 1e-9), g.rOuter);
  ok('HIVE: opening flat edge at manual bottom 53.5 in', near(g.flat[1], MANUAL.openBottom, 1e-9), g.flat[1]);
  ok('HIVE: opening flat edge y matches field CAD (52.6 +/- 0.5 in)', Math.abs(g.flat[0] - 52.6) < 0.5, g.flat[0]);
  ok('HIVE: opening peak within 0.5 in of manual top 65.6 in', Math.abs(g.peak[1] - MANUAL.openTop) < 0.5, g.peak[1]);
  ok('HIVE: opening segment is 14.0 in tall (manual Fig 9-11)', near(Math.hypot(g.peak[0] - g.flat[0], g.peak[1] - g.flat[1]), 14, 1e-9));
  ok('HIVE: tilt angle near the 30 deg label (26.4 deg)', g.alphaDeg > 24 && g.alphaDeg < 31, g.alphaDeg);
  ok('HIVE: opening normal points up and toward the audience', g.u0[0] < -0.8 && g.u0[1] > 0.4, g.u0);
  ok('HIVE: normal is perpendicular to the opening', near(g.u0[0] * g.t0[0] + g.u0[1] * g.t0[1], 0, 1e-12));
  const c0 = M.hiveCells(0);
  ok('HIVE state 0: audience-side CELL A opening starts at the flat edge', near(c0.A.open[0][0], g.flat[0], 1e-9) && near(c0.A.open[0][1], g.flat[1], 1e-9));
  ok('HIVE state 0: CELL A opening peak at the computed peak', near(c0.A.open[1][0], g.peak[0], 1e-9) && near(c0.A.open[1][1], g.peak[1], 1e-9));
  ok('HIVE state 0: down CELL B lowest corner ~ manual bottom 30.6 (within 4 in)', Math.abs(Math.min(...c0.B.corners.map((q) => q[1])) - MANUAL.hiveBottom) < 4, Math.min(...c0.B.corners.map((q) => q[1])));
  const phiT = g.phiTip, c1 = M.hiveCells(phiT), mirY = 2 * MANUAL.pivotY;
  ok('HIVE tip: 52.85 deg rock (2 x 26.42 deg); state 1 = body rotated 2*alpha about the pivot', near(phiT * R2D, 52.8485, 0.001) && near(phiT, 2 * g.alphaRad, 1e-12), phiT * R2D);
  ok('HIVE state 1: far-side CELL B is up at the far end, opening starts at the mirrored flat edge (91.22, 53.5)', near(c1.B.open[0][0], mirY - g.flat[0], 1e-9) && near(c1.B.open[0][1], g.flat[1], 1e-9) && near(c1.B.open[0][0], 91.218, 0.002) && c1.B.open[0][0] > MANUAL.pivotY + 15, c1.B.open[0]);
  ok('HIVE state 1: CELL B opening ends at the mirrored ridge (84.99, 66.04)', near(c1.B.open[1][0], mirY - g.peak[0], 1e-9) && near(c1.B.open[1][1], g.peak[1], 1e-9) && near(c1.B.open[1][0], 84.988, 0.002) && near(c1.B.open[1][1], 66.037, 0.002), c1.B.open[1]);
  ok('HIVE state 1: down CELL A on the audience side (34.4 .. 52.3 in), up CELL B on the far side (48.1 .. 66.0 in): the HIVE spans 34.4 .. 66.0 in', near(Math.min(...c1.A.corners.map((q) => q[1])), 34.4, 1e-9) && near(Math.max(...c1.A.corners.map((q) => q[1])), 52.294, 0.01) && near(Math.min(...c1.B.corners.map((q) => q[1])), 48.14, 0.01) && near(Math.max(...c1.B.corners.map((q) => q[1])), g.peak[1], 1e-9) && c1.A.open[0][0] < MANUAL.pivotY - 15 && c1.B.open[0][0] > MANUAL.pivotY + 15, [c1.A.corners.map((q) => +q[1].toFixed(2)), c1.B.corners.map((q) => +q[1].toFixed(2))]);
  const o0 = M.opening(0, MANUAL.pollenDia / 2), o1 = M.opening(1, MANUAL.pollenDia / 2);
  ok('opening(0): A is the flat edge, B is the peak', near(o0.A[0], g.flat[0], 1e-9) && near(o0.B[0], g.peak[0], 1e-9));
  ok('opening(1): A is the far-side flat edge (bottom lip), B is the far-side ridge (top)', near(o1.A[0], mirY - g.flat[0], 1e-9) && near(o1.A[1], g.flat[1], 1e-9) && near(o1.B[0], mirY - g.peak[0], 1e-9) && near(o1.B[1], g.peak[1], 1e-9), [o1.A, o1.B]);
  ok('opening: ball-centre window sMin = R, sMax = 14 - R/sin(roof)', near(o0.sMin, 1.4, 1e-9) && near(o0.sMax, 14 - 1.4 / M.ROOF_SIN, 1e-9) && near(o1.sMax, o0.sMax, 1e-12), [o0.sMin, o0.sMax]);
  ok('opening: state 1 normal is state 0 mirrored (up and toward the far side); the two mouths do not share a place', near(o1.n[0], -o0.n[0], 1e-12) && near(o1.n[1], o0.n[1], 1e-12) && o1.n[0] > 0.8 && o0.n[0] < -0.8 && Math.hypot(o1.A[0] - o0.A[0], o1.A[1] - o0.A[1]) > 35, [o0.n, o1.n]);
  const w = M.bodyToWorld(15, 5, 0), b = M.worldToBody(w[0], w[1], 0);
  ok('bodyToWorld / worldToBody round trip', near(b[0], 15, 1e-9) && near(b[1], 5, 1e-9), b);
  const w2 = M.bodyToWorld(-15, 5, phiT), b2 = M.worldToBody(w2[0], w2[1], phiT);
  ok('bodyToWorld / worldToBody round trip at the tipped pose (phiTip)', near(b2[0], -15, 1e-9) && near(b2[1], 5, 1e-9), b2);
  ok('state 1 up mouth = state 0 up mouth mirrored across the vertical line y = pivotY (same heights, 31.1 in to the far side)', near(o1.A[0], mirY - o0.A[0], 1e-9) && near(o1.A[1], o0.A[1], 1e-9) && near(o1.B[0], mirY - o0.B[0], 1e-9) && near(o1.B[1], o0.B[1], 1e-9) && near(o1.t[0], -o0.t[0], 1e-12) && near(o1.t[1], o0.t[1], 1e-12));
  ok('upCell: audience-side CELL A (+1) is up at state 0, far-side CELL B (-1) at state 1', M.upCell(0) === 1 && M.upCell(phiT) === -1);
  ok('upCell: in a tip the up CELL switches halfway, when the mouth normal is horizontal (phi = alpha)', M.upCell(g.alphaRad * 0.98) === 1 && M.upCell(g.alphaRad * 1.02) === -1 && M.upCell(g.alphaRad + 0.4) === -1 && M.upCell(phiT - 0.01) === -1, [M.upCell(g.alphaRad * 0.98), M.upCell(g.alphaRad * 1.02)]);
}

// ---------- 2. Robot limits / CAD consistency (Master Assembly (1).step) ----------
{
  const lim = M.robotLimits();
  ok('robot limits: back at wall = wall + back = 7.39 in', near(lim.min, 7.39, 1e-9), lim.min);
  ok('robot limits: front stops at HIVE frame base (44.47 in)', near(lim.max, 52.53 - 8.06, 1e-9), lim.max);
  ok('CAD: front + back = overall length', near(CAD.front + CAD.back, CAD.length, 0.02), [CAD.front + CAD.back, CAD.length]);
  ok('CAD: wheel half base 3.70 in', near(CAD.wheelBaseHalf, 3.70, 0.01), CAD.wheelBaseHalf);
  ok('CAD (original): 72 mm printed drum "Body2" on the flywheel shaft -> 2.834 in', near(CAD.shooter.flywheelDia, 2.834, 1e-9) && near(CAD.shooter.drumR, 1.417, 1e-9), CAD.shooter.flywheelDia);
  ok('CAD: 60 mm steel flywheel -> 2.362 in', near(CAD.shooter.steelDia, 2.3622, 0.001), CAD.shooter.steelDia);
  ok('CAD: flywheel shaft axis at F 2.205, z 12.691 in', near(CAD.shooter.flywheelPos[0], 2.205, 1e-9) && near(CAD.shooter.flywheelPos[1], 12.691, 1e-9), CAD.shooter.flywheelPos);
  ok('CAD: hood arc r 3.736 in, ball-guide rail inner arc r 3.801 in', near(CAD.shooter.hoodR, 3.736, 1e-9) && near(CAD.shooter.railR, 3.801, 1e-9));
  ok('CAD (original, no fix): rail arc -90 deg .. -46.7 deg = hood 43.3 deg', near(CAD.shooter.lipDeg, -46.7, 1e-9) && near(CAD.shooter.hoodCadDeg, 43.3, 1e-9));
  // Launch Ramp (root-level STEP solid "Launch Ramp (print)"): torus groove R 2.567, tube 1.398 about (2.205, 12.685)
  const R = MANUAL.pollenDia / 2;
  ok('CAD Launch Ramp: groove (torus R 2.567, tube 1.398 about (2.205, 12.685)) holds the POLLEN centre at 2.563 in from the shaft', near(CAD.shooter.ballR, 2.563, 1e-9) && Math.abs(CAD.shooter.ballR - 2.567) <= 0.005 && Math.abs(1.398 - R) <= 0.005, CAD.shooter.ballR);
  ok('CAD Launch Ramp: drum overlap = 1.417 - (2.563 - 1.40) = 0.254 in', near(CAD.shooter.squeeze, 1.417 - (2.563 - R), 1e-9) && near(CAD.shooter.squeeze, 0.254, 1e-9), CAD.shooter.squeeze);
  // ball guides: scoop torus R 2.756, tube 1.417 -> POLLEN centre 2.756 + (1.417 - 1.40) = 2.774 in; the 72 mm drum only grazes it
  ok('CAD ball guides: scoop torus R 2.756, tube 1.417 -> POLLEN centre 2.756 + 0.017 = 2.773 in (measured 2.774); drum overlap 0.043 in only', near(CAD.shooter.guideR, 2.774, 1e-9) && Math.abs(CAD.shooter.guideR - (2.756 + (1.417 - R))) < 0.002 && near(CAD.shooter.guideSqueeze, 1.417 + R - 2.774, 1e-9) && CAD.shooter.guideSqueeze < 0.05, CAD.shooter.guideSqueeze);
  const fw = CAD.shooter.flywheelPos;
  ok('CAD Launch Ramp: groove runs from straight below the shaft (-90 deg) to the exit face (-15 deg)', CAD.shooter.rampFromDeg === -90 && CAD.shooter.rampToDeg === -15);
  ok('CAD Launch Ramp: release point on the 2.563 in circle at -15 deg = (4.681, 12.028) in', near(Math.hypot(CAD.shooter.exit[0] - fw[0], CAD.shooter.exit[1] - fw[1]), CAD.shooter.ballR, 1e-9) && near(Math.atan2(CAD.shooter.exit[1] - fw[1], CAD.shooter.exit[0] - fw[0]) * R2D, -15, 1e-9) && near(CAD.shooter.exit[0], 4.6807, 0.001) && near(CAD.shooter.exit[1], 12.0276, 0.001), CAD.shooter.exit);
  ok('CAD Launch Ramp: launch angle = exit tangent = -15 + 90 = 75.0 deg', near(CAD.shooter.exitAngle, 75, 1e-9));
  ok('CAD Launch Ramp: entry straight below the shaft on the groove circle = (2.205, 10.128) in', near(CAD.shooter.entry[0], fw[0], 1e-12) && near(CAD.shooter.entry[1], fw[1] - CAD.shooter.ballR, 1e-12), CAD.shooter.entry);
  ok('Hood rack gear setting range 40 .. 70 deg; Hood Lock in a rack tooth gap at 43.3 deg, 0.45 mm (0.018 in) clear, teeth 6 deg apart', CAD.shooter.hoodMinDeg === 40 && CAD.shooter.hoodMaxDeg === 70 && CAD.shooter.hoodLockPitchDeg === 6 && near(CAD.shooter.hoodLockGapIn, 0.45 / 25.4, 0.0005), [CAD.shooter.hoodLockPitchDeg, CAD.shooter.hoodLockGapIn]);
  ok('what-if flat (no ramp): release in the guide scoop at -46.7 deg = (4.107, 10.672) in', near(OLD_PT[0], 4.1075, 0.001) && near(OLD_PT[1], 10.6722, 0.001), OLD_PT);
  ok('DEFAULTS launch point / angle / drum / hood come from the CAD (Launch Ramp, original hood)', DEFAULTS.launchForward === CAD.shooter.exit[0] && DEFAULTS.launchHeight === CAD.shooter.exit[1] && DEFAULTS.launchAngle === CAD.shooter.exitAngle && DEFAULTS.flywheelDia === CAD.shooter.flywheelDia && DEFAULTS.hoodAngle === CAD.shooter.hoodCadDeg);
  ok('DEFAULTS ball mass 25 g (AndyMark POLLEN)', DEFAULTS.ballMass === 0.025);
  ok('DEFAULTS spin is topspin ratio -(1/grip - 1) = -0.67', near(DEFAULTS.spin, -0.67, 1e-9) && DEFAULTS.spin < 0, DEFAULTS.spin);
  ok('manual: POLLEN diameter 2.8 in', MANUAL.pollenDia === 2.8);
  // ---- STEP geometry that drives the intake (Master Assembly (1).step) ----
  const MT = CAD.midtake;
  ok('CAD: overall height 14.11 in (z 0 .. 14.11), back 6.06 in (F -6.06 .. 8.06)', CAD.height === 14.11 && CAD.back === 6.06 && near(CAD.front + CAD.back, CAD.length, 1e-9));
  ok('CAD: mecanum axle at F +/-3.70 in, z 2.45 in', CAD.wheelPos[0] === 3.70 && CAD.wheelPos[1] === 2.45);
  ok('CAD rubber: 4 "Simba\'s Wheel" stations (F, z, r): (6.41, 4.18, 0.79), (4.47, 4.52, 0.63), (3.07, 5.25, 0.63), (1.99, 6.39, 0.63)',
    JSON.stringify(MT.rollerStations) === JSON.stringify([[6.41, 4.18, 0.79], [4.47, 4.52, 0.63], [3.07, 5.25, 0.63], [1.99, 6.39, 0.63]]), MT.rollerStations);
  ok('CAD: driven roller = 32 mm Simba\'s Wheel (1.26 in) on station 3; 20T pulley (-0.92, 3.18) -> 155T 2M belt -> 60T on station 3',
    near(MT.rollerDia, 1.26, 1e-9) && MT.belt.teeth === 155 && MT.belt.station === 2 && MT.belt.motorPulley[0] === -0.92 && MT.belt.motorPulley[1] === 3.18);
  ok('CAD: midtake motor body F -1.61 .. -0.33, z 2.51 .. 3.74 (centre -0.97, 3.13)', MT.motorPos[0] === -0.97 && MT.motorPos[1] === 3.13 && near(MT.motorDia[0], 1.28, 0.005) && near(MT.motorDia[1], 1.23, 0.005));
  ok('CAD: belly plate "Part 19" top z 0.80 in, front edge F 7.35 in', CAD.chassis.belly.z1 === 0.80 && CAD.chassis.belly.F1 === 7.35);
  ok('CAD: Ramp Plate top face (5.10, 0.80) -> (2.42, 1.80)', MT.plate.F0 === 5.10 && MT.plate.z0 === 0.80 && MT.plate.F1 === 2.42 && MT.plate.z1 === 1.80);
  ok('CAD: Left/Right Ramp chute floor arcs r 8.903 about (6.403, 9.897) and r 3.268 about (1.988, 6.395) (the station-4 axle)',
    MT.chute[0].r === 8.903 && MT.chute[0].F === 6.403 && MT.chute[0].z === 9.897 && MT.chute[1].r === 3.268 && MT.chute[1].F === 1.988 && MT.chute[1].z === 6.395 && near(MT.chute[1].F, MT.rollerStations[3][0], 0.01) && near(MT.chute[1].z, MT.rollerStations[3][1], 0.01));
  ok('CAD: ball-guide hook r 0.787 .. 1.170 in about (2.205, 7.731), 180 .. 90 deg', MT.hook.rIn === 0.787 && MT.hook.rOut === 1.170 && MT.hook.F === 2.205 && MT.hook.z === 7.731);
  ok('CAD: turret deck hole r 2.20 in at F 0, gear r 2.42 in, deck z 7.26 .. 7.51, F -6.06 .. 6.06',
    CAD.turret.deck.holeR === 2.20 && CAD.turret.deck.holeF === 0 && CAD.turret.gearR === 2.42 && CAD.turret.deck.z0 === 7.26 && CAD.turret.deck.z1 === 7.51 && CAD.turret.deck.F0 === -6.06 && CAD.turret.deck.F1 === 6.06);
}

// ---------- 2b. POLLEN path through the intake follows the CAD faces (under the wheels, not over them) ----------
{
  const R = MANUAL.pollenDia / 2, mt = CAD.midtake, path = M.midtakePath(), pts = path.pts;
  ok('midtake path: starts on the floor in front of the robot (F 10.60, centre z = ball radius 1.40)', near(pts[0][0], 10.60, 1e-9) && near(pts[0][1], R, 1e-9) && pts[0][0] > CAD.front, pts[0]);
  const pe = pts[pts.length - 1];
  ok('midtake path: ends at the hood entry, straight below the shaft', near(pe[0], CAD.shooter.entry[0], 0.002) && near(pe[1], CAD.shooter.entry[1], 0.002), pe);
  // the ball goes IN under the front of the robot: in front of the front axle (F >= 3.70) the top of the POLLEN stays
  // below the top of the wheels (z 4.50) and it is below the axle (z 2.45) at the front of the wheel (F 5.75)
  const WTOP = CAD.wheelPos[1] + CAD.wheelRadius;
  const frontPts = pts.filter((q) => q[0] >= CAD.wheelPos[0]);
  ok('POLLEN enters under the front of the robot: in front of the axle (F >= 3.70) its top stays below the wheel top (4.50)', frontPts.every((q) => q[1] + R < WTOP), Math.max(...frontPts.map((q) => q[1] + R)));
  let zAtWheelFront = null;
  for (let i = 1; i < pts.length; i++) if (pts[i][0] <= 5.75) { const a = pts[i - 1], b = pts[i], f = (5.75 - a[0]) / (b[0] - a[0]); zAtWheelFront = a[1] + f * (b[1] - a[1]); break; }
  ok('POLLEN centre is below the axle (z 2.45) where the front wheel starts (F 5.75): z 2.20 on the belly plate', zAtWheelFront != null && zAtWheelFront < CAD.wheelPos[1], zAtWheelFront);
  ok('POLLEN climbs above the axle height only behind the front axle (nothing above z 4.5 in front of F 3.0)', pts.filter((q) => q[1] > 4.5).every((q) => q[0] < 3.0));
  // tunnel: belly plate centre z = 0.80 + 1.40 from F 7.35 to F 5.35
  const bellyPts = pts.filter((q) => q[0] <= 7.351 && q[0] >= 5.34);
  ok('POLLEN rides on the belly plate "Part 19": centre z = 0.80 + 1.40 = 2.20 in from F 7.35 to 5.35', bellyPts.length >= 2 && bellyPts.every((q) => near(q[1], 2.20, 0.005)), bellyPts);
  // Ramp Plate: centre 1.40 in normal to the top face (20.46 deg)
  const aP = Math.atan(1.0 / 2.68), rampPts = pts.filter((q) => q[0] <= 5.36 && q[0] >= 3.80 && q[1] < 2.80);
  ok('POLLEN climbs the Ramp Plate: centre 1.40 in above the top face (5.10, 0.80) -> (2.42, 1.80)',
    rampPts.length >= 2 && rampPts.every((q) => near((q[1] - 0.80 - (5.10 - q[0]) * Math.tan(aP)) * Math.cos(aP), R, 0.01)), rampPts);
  // chute floor arcs: centre distance = floor radius - ball radius
  const arc2 = pts.filter((q) => q[0] < 3.0 && q[0] > 0.6 && q[1] < 5.1);
  const arc1 = pts.filter((q) => q[1] >= 5.3 && q[1] < 6.6 && q[0] < 0.7);
  ok('POLLEN rides on the Left/Right Ramp lower arc (r 8.903): centre r = 7.503 in about (6.403, 9.897)',
    arc2.length >= 4 && arc2.every((q) => near(Math.hypot(q[0] - mt.chute[0].F, q[1] - mt.chute[0].z), mt.chute[0].r - R, 0.01)), arc2);
  ok('POLLEN rides on the Left/Right Ramp upper arc (r 3.268 about 1.988, 6.395): centre r = 1.868 in',
    arc1.length >= 4 && arc1.every((q) => near(Math.hypot(q[0] - mt.chute[1].F, q[1] - mt.chute[1].z), mt.chute[1].r - R, 0.01)), arc1);
  // squeezed against the Simba's Wheel rollers: stations 2, 3 on the lower arc, station 4 on the upper arc
  const squee = (i) => pts.reduce((a, q) => Math.min(a, Math.hypot(q[0] - mt.rollerStations[i][0], q[1] - mt.rollerStations[i][1]) - (mt.rollerStations[i][2] + R)), 9);
  ok('chute: POLLEN is pinched against Simba station 2 (4.47, 4.52) at the plate top (0.05 .. 0.25 in squeeze)', squee(1) < -0.05 && squee(1) > -0.25, squee(1));
  ok('chute: POLLEN is pinched against Simba station 3 (3.07, 5.25) on the lower arc (0.1 .. 0.3 in squeeze)', squee(2) < -0.1 && squee(2) > -0.3, squee(2));
  ok('chute: POLLEN is pinched against Simba station 4 (1.99, 6.39) on the upper arc (0.1 .. 0.25 in squeeze)', squee(3) < -0.1 && squee(3) > -0.25, squee(3));
  // straight up through the turret deck hole (r 2.20 in about F 0), then the ball-guide hook
  const dk = CAD.turret.deck, inDeck = pts.filter((q) => q[1] > dk.z0 - 0.2 && q[1] < dk.z1 + 0.2 && q[0] < 1.0);
  ok('POLLEN passes through the turret deck hole (r 2.20 in about F 0): centre F within 0.80 in of F 0 at z 7.26 .. 7.51',
    inDeck.length >= 2 && inDeck.every((q) => Math.abs(q[0] - dk.holeF) + R <= dk.holeR + 0.01), inDeck);
  const onHook = pts.filter((q) => q[1] > 7.8 && q[0] > -1 && q[0] < 2.1);
  ok('POLLEN rides on the outside of the Left/Right Ball Guide hook: centre r 2.481 in about (2.205, 7.731)',
    onHook.length >= 4 && onHook.every((q) => near(Math.hypot(q[0] - mt.hook.F, q[1] - mt.hook.z), mt.rHook, 0.01)), onHook);
  // continuity: no step in the CAD ball-centre polyline (largest gap between neighbouring points)
  let maxGap = 0, maxAt = null;
  for (let i = 1; i < mt.ballPath.length; i++) { const g = Math.hypot(mt.ballPath[i][0] - mt.ballPath[i - 1][0], mt.ballPath[i][1] - mt.ballPath[i - 1][1]); if (g > maxGap) { maxGap = g; maxAt = [mt.ballPath[i - 1], mt.ballPath[i]]; } }
  ok('CAD ball path is continuous: largest gap between neighbouring points <= 0.70 in', maxGap <= 0.70, [maxGap, maxAt]);
  // Ramp Plate -> chute join: roll on r = R about the inner corner of the chute strip's lower end face (2.896, 1.715)
  {
    const aJ = mt.chute[0].a0 * D2R, kF = mt.chute[0].F + mt.chute[0].r * Math.cos(aJ), kZ = mt.chute[0].z + mt.chute[0].r * Math.sin(aJ);
    const roll = mt.ballPath.filter((q) => q[0] > 3.0 && q[0] < 3.9 && q[1] > 2.75 && q[1] < 3.05);
    ok('chute strip lower inner corner (2.896, 1.715): POLLEN centre rolls over it on r = 1.40 in', near(kF, 2.896, 0.004) && near(kZ, 1.715, 0.004) && roll.length >= 3 && roll[0][1] < 2.80 && roll.every((q) => near(Math.hypot(q[0] - kF, q[1] - kZ), R, 0.004)), roll);
    ok('plate line -> corner roll -> chute centre arc: no vertical step at the join (tangent point (3.447, 3.001))', near(roll[roll.length - 1][0], 3.447, 0.004) && near(roll[roll.length - 1][1], 3.001, 0.004), roll[roll.length - 1]);
  }
  // turret deck "Part 1" half ring: the POLLEN turns round the hook tip 1.33 in from the ring end corner (ball r 1.40): a 0.07 in graze in the CAD
  {
    const endF = -1.051, endX = -1.070;                 // ring end face at 135.5 deg: F -1.051 in, x -1.070 in (r 1.50 in)
    let dMin = 9;
    for (let z = 7.51; z <= 7.5701; z += 0.01) { const F = mt.hook.F - mt.hook.rOut - Math.sqrt(mt.rTip * mt.rTip - (mt.hook.z - z) * (mt.hook.z - z)); dMin = Math.min(dMin, Math.hypot(F - endF, endX)); }
    ok('CAD: POLLEN grazes the turret Part 1 ring end by 0.07 in as it turns round the hook tip (centre 1.327 in from the corner)', dMin > 1.30 && dMin < R && near(R - dMin, 0.073, 0.01), [dMin, R - dMin]);
  }
  ok('CAD: 2 x GB 32 mm omni pods (F -2.75, z 0.62, r 0.63) touch the floor (bottom z -0.01); mecanum wheels bottom z 0.40',
    CAD.chassis.pods.pos[0] === -2.75 && CAD.chassis.pods.pos[1] === 0.62 && CAD.chassis.pods.r === 0.63 && near(CAD.chassis.pods.pos[1] - CAD.chassis.pods.r, 0, 0.02) && near(CAD.wheelPos[1] - CAD.wheelRadius, 0.40, 0.01));
  ok('CAD: shooter motor body F -0.76 .. 0.51 in, z 12.66 .. 13.88 in (centre -0.12, 13.27; size 1.27 x 1.22)', near(CAD.shooter.motorSize[0], 1.27, 1e-9) && near(CAD.shooter.motorSize[1], 1.22, 1e-9) && near(CAD.shooter.motorPos[0] - CAD.shooter.motorSize[0] / 2, -0.76, 0.01) && near(CAD.shooter.motorPos[0] + CAD.shooter.motorSize[0] / 2, 0.51, 0.01) && near(CAD.shooter.motorPos[1] - CAD.shooter.motorSize[1] / 2, 12.66, 0.01) && near(CAD.shooter.motorPos[1] + CAD.shooter.motorSize[1] / 2, 13.88, 0.01));
  ok('midtake path length 17 .. 19 in', path.length > 17 && path.length < 19, path.length);
}

// ---------- 3. Launch model ----------
{
  const p = P({ grip: 0.6 });
  const L = M.launchInfo(p, 6000);
  const rim = 2 * Math.PI * (6000 / 60) * (1.417 * INCH_M);
  ok('6000 rpm on the 72 mm drum -> rim speed 22.61 m/s', near(L.vfw, rim, 1e-9) && near(rim, 22.61, 0.01), L.vfw);
  ok('exit speed scales linearly with rpm and grip', near(L.v0, 0.6 * rim, 1e-12) && near(M.launchInfo(p, 3000).v0, L.v0 / 2, 1e-12));
  ok('spin ratio r * omega / v equals p.spin (-0.67, topspin)', near(L.spin * (p.ballDia / 2 * INCH_M) / L.v0, -0.67, 1e-12) && L.spin < 0, L.spin);
  ok('rpmForExitSpeed inverts launchInfo', near(M.rpmForExitSpeed(p, L.v0), 6000, 1e-9));
  const launchY = (p.robotY + p.launchForward), okY = near(L.y0 / INCH_M, launchY, 1e-12);
  ok('launch point = robotY + launchForward, launchHeight', okY && near(L.z0 / INCH_M, p.launchHeight, 1e-12));
  // Magnus coefficient is clamped in both directions
  const c = M.makeCtx(p, 0);
  ok('topspin Magnus coefficient is clamped at -ClMax (-0.33)', near(Math.max(-c.ClMax, Math.min(c.ClMax, c.ClK * c.r * (c.spinPerV0 * 4000 * c.v0PerRpm) / (4000 * c.v0PerRpm))), -0.33, 1e-9));
}

// ---------- 4. Vacuum projectile vs analytic solution (what-if flat launcher: its arc crosses the mouth face) ----------
{
  const p = P({ ...FLAT, Cd: 0, spin: 0, ClMax: 0, robotY: 20 });
  const rpm = 4500;
  const L = M.launchInfo(p, rpm);
  const r = M.simulateShot(p, 0, rpm);
  const g = M.hiveGeometry();
  const ay = L.vy, az = L.vz, y0 = L.y0, z0 = L.z0;
  const qa = -0.5 * p.gravity * g.u0[1];
  const qb = ay * g.u0[0] + az * g.u0[1];
  const qc = (y0 - g.flat[0] * INCH_M) * g.u0[0] + (z0 - g.flat[1] * INCH_M) * g.u0[1];
  const disc = qb * qb - 4 * qa * qc;
  const tCross = (-qb - Math.sqrt(disc)) / (2 * qa);
  const ya = y0 + ay * tCross, za = z0 + az * tCross - 0.5 * p.gravity * tCross * tCross;
  ok('vacuum: numerical crossing time matches analytic (< 1e-4 s)', Math.abs(r.cross.t - tCross) < 1e-4, [r.cross.t, tCross]);
  ok('vacuum: crossing point matches analytic (< 1e-3 in)', Math.abs(r.cross.y - ya / INCH_M) < 1e-3 && Math.abs(r.cross.z - za / INCH_M) < 1e-3, [r.cross.y, ya / INCH_M, r.cross.z, za / INCH_M]);
  {
    const rpmLow = 1200, L2 = M.launchInfo(p, rpmLow), r2 = M.simulateShot(p, 0, rpmLow);
    ok('vacuum: low arc falls short without scoring', r2.zone === 'short' && r2.margin < -20, [r2.zone, r2.margin]);
    const apexA = (L2.z0 + L2.vz * L2.vz / (2 * p.gravity)) / INCH_M;
    ok('vacuum: apex height matches analytic', Math.abs(r2.apex - apexA) < 1e-3, [r2.apex, apexA]);
  }
  {
    // fast shot that leaves the view while still rising: the reported apex is the true apex, not the height at the right edge
    const pv = P({ ...FLAT, Cd: 0, spin: 0, ClMax: 0, robotY: 20 });
    const L3 = M.launchInfo(pv, 4500), r3 = M.simulateShot(pv, 0, 4500);
    const apexA = (L3.z0 + L3.vz * L3.vz / (2 * pv.gravity)) / INCH_M;
    ok('apex is tracked past the right edge of the view (true apex)', r3.apexT > r3.flightTime && Math.abs(r3.apex - apexA) < 0.01 && r3.apex > r3.trace[r3.trace.length - 1][2] + 5, [r3.apex, apexA, r3.apexT, r3.flightTime]);
    const d4 = M.simulateShot(P({ ...FLAT, robotY: 20 }), 0, 4000);
    ok('flat hood 4,000 rpm shot from 20 in: peak height ~70 in, above the 66.4 in at the view edge', d4.apex > 68.5 && d4.apex < 72 && d4.apexT > d4.flightTime, [d4.apex, d4.apexT, d4.flightTime]);
  }
}

// ---------- 5. Integrator convergence with drag + Magnus ----------
{
  const p = P();
  const a = M.simulateShot(p, 0, 3900);
  const c = M.makeCtx(p, 0);
  const fast = M.evalShot(c, 3900);
  ok('drag+Magnus: 3 ms fast step agrees with 1 ms trace (< 0.01 in at the plane)', Math.abs(fast.s - a.cross.s) < 0.01, [fast.s, a.cross.s]);
  const dr = M.evalShot(M.makeCtx(P({ ...STEEP, robotY: 10 }), 0), 3560.9);
  const vac = M.evalShot(M.makeCtx(P({ ...STEEP, robotY: 10, Cd: 0 }), 0), 3560.9);
  ok('drag + Magnus change the crossing point measurably (0.5 in)', Math.abs(vac.s - dr.s) > 0.2, [vac.s, dr.s]);
  let last = -Infinity, mono = true;
  for (let rpm = 600; rpm <= 6000; rpm += 300) { const e = M.evalShot(c, rpm); if (e.crossed) { if (e.s < last - 1e-6) mono = false; last = e.s; } }
  ok('crossing coordinate s grows with rpm', mono);
}

// ---------- 6. Zones & solver ----------
{
  const p = P({ ...FLAT, robotY: 20 });
  const c = M.makeCtx(p, 0);
  const lo = M.evalShot(c, 50); const hi = M.evalShot(c, 6000); const low = M.evalShot(c, 2500);
  ok('very low rpm falls short', lo.margin < 0 && lo.zone === 'short' && !lo.crossed, lo.zone);
  ok('a low shot that crosses far under the mouth is short, not a rim hit', low.margin < 0 && low.zone === 'short', [low.zone, low.s]);
  ok('old flat hood: 6000 rpm from 20 in still passes under the opening (does not score)', hi.crossed && hi.margin < 0 && hi.zone === 'short', [hi.zone, hi.s, hi.margin]);
  // the old flat CAD hood (43.3 deg) cannot reach the CELL at any allowed distance
  const g = M.hiveGeometry(), R = MANUAL.pollenDia / 2;
  const need = Math.atan2(g.flat[1] + R * g.t0[1] - p.launchHeight, g.flat[0] + R * g.t0[0] - (M.robotLimits().min + p.launchForward)) * R2D;
  ok('field check (what-if flat): the lowest passable mouth point needs ~46.4 deg from the closest robot position', near(need, 46.45, 0.1), need);
  ok('old CAD launch angle 43.3 deg is below that: no shot can enter the mouth', p.launchAngle < need - 1, [p.launchAngle, need]);
  let winAny = 0, scoreAny = 0, poses = 0;
  for (const st of [0, 1]) {
    for (let y = 7.4; y <= 44.41; y += 1.85) {
      const s = M.solveWindow(P({ ...FLAT, robotY: y }), st, { step: 50 }); poses++;
      if (s.windows.length) winAny++;
      const cc = M.makeCtx(P({ ...FLAT, robotY: y }), st);
      for (let rpm = 100; rpm <= 6000; rpm += 100) if (M.evalShot(cc, rpm).margin >= 0) scoreAny++;
    }
  }
  ok('old flat hood: no RPM window exists for any allowed robot position (both HIVE states)', winAny === 0 && scoreAny === 0, { poses, winAny, scoreAny });
  const sw20 = M.solveWindow(P({ ...FLAT, robotY: 20 }), 0);
  ok('old flat hood: solver at 20 in reports no window and no sweet spot (no crash)', sw20.windows.length === 0 && sw20.sweet === null && sw20.maxExit > 480, sw20.maxExit);
  // ORIGINAL CAD with the Launch Ramp (75.0 deg, 72 mm drum, 25 g ball): state 0 (CELL A up) scores from the back
  // limit (7.39 in) to 31.08 in.  Near 30 in the window splits in two and the last window is narrow (31 in:
  // 2,528 .. 2,539 rpm), so the solver refines each local maximum.  From 31.1 in the ball rises along the mouth
  // face and its sphere clips the lip corner on the way up: no clean pass, so the window ends there.
  const swNew10 = M.solveWindow(P({ robotY: 10 }), 0), swNew12 = M.solveWindow(P({ robotY: 12 }), 0), swNew15 = M.solveWindow(P({ robotY: 15 }), 0);
  ok('Launch Ramp 75 deg, 25 g: state 0 windows at 10 in (2377..2584), 12 in (2341..2556), 15 in (2291..2516) rpm',
    swNew10.sweet && swNew12.sweet && swNew15.sweet && near(swNew10.sweet.lo, 2376.5, 1) && near(swNew10.sweet.hi, 2584.3, 1) && near(swNew12.sweet.lo, 2341.3, 1) && near(swNew12.sweet.hi, 2555.5, 1) && near(swNew15.sweet.lo, 2290.9, 1) && near(swNew15.sweet.hi, 2515.6, 1) && swNew10.windows.length === 1,
    [swNew10.sweet, swNew12.sweet, swNew15.sweet]);
  ok('Launch Ramp 75 deg: scores at 7.4 in, 26 in, 30 in and 31 in, not at 31.2 in or farther', [7.4, 7.5, 8, 20, 25, 26, 30, 31].every((d) => M.solveWindow(P({ robotY: d }), 0).windows.length > 0) && [31.2, 32, 34, 36, 40, 44].every((d) => M.solveWindow(P({ robotY: d }), 0).windows.length === 0));
  ok('Launch Ramp 75 deg: solver finds the last narrow window (31 in: 2,528 .. 2,539 rpm, best 2,533, clearance 0.24 in)', (() => { const w31 = M.solveWindow(P({ robotY: 31 }), 0); return w31.windows.length === 1 && w31.sweet && near(w31.sweet.lo, 2527.7, 1) && near(w31.sweet.hi, 2539.3, 1) && near(w31.sweet.mid, 2533.5, 1) && near(w31.sweet.margin, 0.24, 0.01) && M.solveWindow(P({ robotY: 31.1 }), 0).windows.length === 0; })());
  ok('Launch Ramp 75 deg: from 31.2 in no RPM scores; the long lobs clip the lip corner on the way up (31.5 in, 2,450 rpm: lip hit, gap -0.9 in, not a score)', [31.2, 31.5, 32, 34].every((y) => [2200, 2450, 2700, 3000].every((r) => M.evalShot(M.makeCtx(P({ robotY: y }), 0), r).zone !== 'score')) && (() => { const q = M.simulateShot(P({ robotY: 31.5 }), 0, 2450); return q.zone === 'lowRim' && Number.isFinite(q.gap) && q.gap < 0 && q.gap > -1.5 && near(q.hit.y, 52.782, 0.06) && near(q.hit.z, 53.5, 0.06); })());
  ok('low-RPM shots far below the mouth stay SHORT with a finite clearance (27.5 in, 1,000 rpm: margin -9, gap 34.5 in, no rim flag)', (() => { const q = M.evalShot(M.makeCtx(P({ robotY: 27.5 }), 0), 1000); return q.zone === 'short' && q.margin <= -9 && Number.isFinite(q.gap) && q.gap > 10; })());
  ok('a shot that rises along the face and crosses the plane line below the lip is SHORT (30 in, 2,140 rpm: clean pass, crossing 4.7 in below the lip, not a score)', (() => { const q = M.evalShot(M.makeCtx(P({ robotY: 30 }), 0), 2140); return q.zone === 'short' && q.margin < 0 && near(q.s, -4.74, 0.1) && Number.isFinite(q.gap) && q.gap > 0; })());
  ok('Launch Ramp 75 deg: one speed (2,430 rpm, state 0) scores at every distance from 7.4 to 30.3 in in 0.1 in steps', (() => { for (let y = 7.4; y <= 30.301; y += 0.1) if (M.evalShot(M.makeCtx(P({ robotY: y }), 0), 2430).margin < 0) return false; return true; })());
  ok('Launch Ramp 75 deg: one speed (2,430 rpm, state 0) scores at every distance from 7.5 to 25 in in 0.5 in steps', (() => { for (let y = 7.5; y <= 25.001; y += 0.5) if (M.evalShot(M.makeCtx(P({ robotY: y }), 0), 2430).margin < 0) return false; return true; })());
  ok('Launch Ramp 75 deg: default pose (12 in) scores at the default 2,450 rpm with more than 5 in clearance', M.simulateShot(P(), 0, DEFAULTS.shooter).zone === 'score' && M.simulateShot(P(), 0, DEFAULTS.shooter).margin > 5);
  ok('Launch Ramp: the hood rack setting does not change the shot (model ignores hoodAngle)', [43.3, 50, 60, 70].every((h) => M.simulateShot(P({ hoodAngle: h }), 0, 2450).margin === M.simulateShot(P({ hoodAngle: 43.3 }), 0, 2450).margin));
  // what-if (no ramp): the flat original hood (40 .. 43.3 deg) never scores; at 60 / 70 deg the solver finds windows
  ok('what-if flat: 40 deg and 43.3 deg do not score from any allowed position (both states)', [40, 43.3].every((a) => { for (const st of [0, 1]) for (let y = 7.4; y <= 44.41; y += 2.5) if (M.solveWindow(atAngle(P({ robotY: y }), a), st, { step: 60 }).windows.length) return false; return true; }));
  ok('what-if steep: 60 deg at 10 in gives 2711..3115 rpm (state 0); state 1 has no window (far-side mouth)', (() => { const a = M.solveWindow(atAngle(P({ robotY: 10 }), 60), 0), b = M.solveWindow(atAngle(P({ robotY: 10 }), 60), 1); return a.sweet && near(a.sweet.lo, 2711.3, 1) && near(a.sweet.hi, 3114.8, 1) && b.windows.length === 0 && b.sweet === null; })());
  ok('what-if steep: 70 deg still scores from 10 in', M.solveWindow(atAngle(P({ robotY: 10 }), 70), 0).windows.length > 0);
  // What-if: with a steeper release angle the same solver finds real windows.
  const ps = P(STEEP);
  const sw = M.solveWindow(P({ ...STEEP, robotY: 10 }), 0);
  ok('what-if 56.35 deg from 10 in: a scoring window exists inside 0..6000 rpm', sw.windows.length >= 1 && sw.sweet, sw.windows);
  {
    const cs = M.makeCtx(P({ ...STEEP, robotY: 10 }), 0);
    const { lo: wlo, hi: whi, mid } = sw.sweet;
    ok('sweet spot is inside the window', mid > wlo && mid < whi);
    ok('sweet spot scores with real clearance', M.evalShot(cs, mid).margin > 0.5, M.evalShot(cs, mid));
    ok('window edges score just inside', M.evalShot(cs, wlo + 1).margin >= 0 && M.evalShot(cs, whi - 1).margin >= 0, [M.evalShot(cs, wlo + 1).margin, M.evalShot(cs, whi - 1).margin]);
    ok('outside the window edges miss', M.evalShot(cs, wlo - 1.5).margin < 0 && M.evalShot(cs, whi + 1.5).margin < 0, [M.evalShot(cs, wlo - 1.5).margin, M.evalShot(cs, whi + 1.5).margin]);
    let bruteLo = null, bruteHi = null;
    for (let r = 0; r <= 6000; r += 1) { const sc = M.evalShot(cs, r).margin >= 0; if (sc) { if (bruteLo === null) bruteLo = r; bruteHi = r; } }
    ok('brute force 1 rpm scan finds one window matching the solver (+/- 1 rpm)', sw.windows.length === 1 && Math.abs(bruteLo - wlo) <= 1.01 && Math.abs(bruteHi - whi) <= 1.01, [bruteLo, bruteHi, wlo, whi]);
    const s2 = M.solveWindow(P({ ...STEEP, robotY: 10 }), 0, { step: 10 });
    ok('solver result independent of scan step (10 vs 20)', Math.abs(s2.sweet.lo - wlo) < 0.05 && Math.abs(s2.sweet.hi - whi) < 0.05);
    console.log('      what-if 56.35 deg, 10 in: scores ' + wlo + ' .. ' + whi + ' rpm, sweet ' + mid + ' rpm, clearance ' + sw.sweet.margin + ' in');
  }
  // sweep at the steeper angle: every solved window is real (inside scores, outside misses)
  let sweepBad = 0, checked = 0, solvable = 0;
  for (let y = 7.4; y <= 44.4; y += 1.85) {
    for (const st of [0, 1]) {
      for (const ang of [50, 56.35, 62]) {
        const pp = atAngle(P({ robotY: y }), ang);
        const s = M.solveWindow(pp, st, { step: 25 });
        checked++;
        if (s.sweet) {
          solvable++;
          const cc = M.makeCtx(pp, st);
          const m1 = s.sweet.lo > 0 ? M.evalShot(cc, s.sweet.lo - 1).margin : -1;
          const m2 = M.evalShot(cc, s.sweet.mid).margin;
          const m3 = s.sweet.hi < 6000 ? M.evalShot(cc, s.sweet.hi + 1).margin : -1;
          if (!(m2 >= 0 && m1 < 0 && m3 < 0)) sweepBad++;
          if (s.sweet.lo < 0 || s.sweet.hi > 6000) sweepBad++;
        }
      }
    }
  }
  ok('sweep: every solved window is real (inside scores, edges miss)', sweepBad === 0, sweepBad);
  console.log('      sweep at 50/56.35/62 deg: ' + solvable + ' of ' + checked + ' poses can score within 6000 rpm');
  // after a tip (state 1) the far-side CELL B is up and its mouth faces away from the audience: no audience-side shot
  const sw1 = M.solveWindow(P({ ...STEEP, robotY: 10 }), 1);
  ok('state 1 (far-side CELL B up): no RPM window at 56.35 deg / 10 in, at 75 deg from any legal position, or in between', sw1.windows.length === 0 && sw1.sweet === null && [7.4, 10, 12, 15, 20, 25, 30, 31, 37.5, 40, 44].every((y) => M.solveWindow(P({ robotY: y }), 1).windows.length === 0));
  ok('state 1: a clean drop into the far-side mouth needs a 70.8 deg descent (model); the Launch Ramp gives at most 69.2 deg there', near(M.farSideNeedDeg(), 70.82, 0.03) && M.farSideNeedDeg() > 69.2, M.farSideNeedDeg());
}

// ---------- 7. Ball rest inside the CELL, tipping (what-if steeper release) ----------
{
  const p = P({ ...STEEP, robotY: 10 });
  const sw = M.solveWindow(p, 0);
  const shot = M.simulateShot(p, 0, sw.sweet.mid);
  ok('trace shot scores', shot.zone === 'score');
  ok('trace has a smooth path', shot.trace.length > 50 && shot.trace[0][0] === 0);
  ok('resting place is inside CELL A (body coords)', shot.cellRest && shot.cellRest.s > M.hiveGeometry().rInner && shot.cellRest.s < M.hiveGeometry().rOuter && shot.cellRest.t >= 1.39 && shot.cellRest.t <= shot.opening.sMax + 0.01, shot.cellRest);
  const wr = M.bodyToWorld(shot.cellRest.s, shot.cellRest.t, 0);
  ok('rest point inside cell polygon in world view', wr[0] > 60 && wr[0] < 72 && wr[1] > 40 && wr[1] < 70, wr);
  {
    const g = M.hiveGeometry(), cx = shot.cross.t;
    let insideAll = true, n = 0, sLo = 1e9, sHi = -1e9, tLo = 1e9, tHi = -1e9;
    for (const q of shot.trace) {
      if (q[0] < cx + 2 * 1.4 / (shot.cross.speed * Math.sin(1.2)) + 0.05) continue;
      const [bs, bt] = M.worldToBody(q[1], q[2], 0); n++;
      if (bs < g.rInner - 0.05 || bs > g.rOuter + 0.05 || bt < 1.25 || bt > g.hMax + 0.05) insideAll = false;
      sLo = Math.min(sLo, bs); sHi = Math.max(sHi, bs); tLo = Math.min(tLo, bt); tHi = Math.max(tHi, bt);
    }
    ok('scoring trace stays inside the CELL after it enters (body s in [rInner, rOuter], t in [R, hMax])', n > 5 && insideAll, { n, sLo, sHi, tLo, tHi });
    ok('ball ends in the back-bottom pocket of the CELL', Math.abs(shot.cellRest.s - (g.rInner + 1.4)) < 0.3 && Math.abs(shot.cellRest.t - 1.4) < 0.05, shot.cellRest);
  }
  for (const [rpm, z0, nm] of [[sw.sweet.lo - 15, 'lowRim', 'low'], [sw.sweet.hi + 15, 'highRim', 'high']]) {
    const b = M.simulateShot(p, 0, rpm);
    const e = b.trace[b.trace.length - 1];
    // low: falls to the floor in front of the HIVE; high: rebounds past the CELL and comes down behind it
    const out = nm === 'low' ? e[2] < 4 : b.trace.some((q) => q[0] > b.cross.t + 0.05 && q[1] > b.cross.y + 3 && q[2] < b.cross.z - 5);
    ok(nm + ' miss (' + rpm.toFixed(0) + ' rpm) clanks off the lip and never enters the CELL', b.zone === z0 && !b.cellRest && out, [b.zone, e]);
  }
  const hive = M.newHive();
  let tippedAt = 0;
  for (let i = 1; i <= 8; i++) { const t = M.scorePollen(hive, p, { s: shot.cellRest.s, t: shot.cellRest.t }); if (t) tippedAt = i; }
  ok('HIVE tips on the 8th POLLEN', tippedAt === 8 && hive.tips === 1 && hive.state === 1 && hive.contents.length === 0 && hive.weight === 0, { tippedAt, hive });
  ok('HIVE TIP = 20 points', M.hivePoints(hive) === 20, M.hivePoints(hive));
  M.scorePollen(hive, p, { s: -15, t: 5 }); M.scorePollen(hive, p, { s: -15, t: 5 });
  ok('2 POLLEN left in CELL add 2 points each', M.hivePoints(hive) === 24, M.hivePoints(hive));
  // after the TIP the far-side CELL B is up: from the audience side no RPM scores; the shots miss or clip the ridge edge
  const sw1 = M.solveWindow(p, 1), shot1 = M.simulateShot(p, 1, sw.sweet.mid);
  ok('after the TIP (state 1): solver finds no window and no sweet spot at 56.35 deg / 10 in', sw1.windows.length === 0 && sw1.sweet === null, sw1.windows);
  ok('state 1: shots from the audience side never score and never rest in a CELL (fall short or clip the rim)', [1500, 2000, 2200, 2450, 2700, 3000].every((r) => { const q = M.simulateShot(p, 1, r); return q.zone !== 'score' && q.cellRest === null; }) && shot1.zone !== 'score' && shot1.cellRest === null, shot1.zone);
  // the ridge hit is the ridge corner of the far-side mouth: y 84.99, z 66.04 in (state-1 ridge, mirrored from the audience-side one)
  { const q = M.simulateShot(P(), 1, 3010); ok('state 1: a lob that reaches the far-side mouth hits the ridge corner at (84.99, 66.04) and clanks away, clearance -1.3 in (finite)', q.zone === 'highRim' && q.hit && near(q.hit.y, 84.988, 0.05) && near(q.hit.z, 66.037, 0.05) && q.margin < 0 && Number.isFinite(q.gap) && near(q.gap, -1.28, 0.05), [q.zone, q.hit && q.hit.y, q.hit && q.hit.z, q.margin, q.gap]); }
  // what-if very steep (85 deg) from 10 in: the far-side mouth can be scored when the drop is steep enough
  { const p85 = atAngle(P({ robotY: 10 }), 85), s85 = M.solveWindow(p85, 1), q = M.simulateShot(p85, 1, s85.sweet.mid);
    ok('what-if 85 deg, 10 in, state 1: a steep drop scores into the far-side CELL B (window 4,142.6..4,187.6 rpm, 2.6 in clear, entry 83 deg, rest in CELL B)', s85.sweet && near(s85.sweet.lo, 4142.6, 1) && near(s85.sweet.hi, 4187.6, 1) && near(s85.sweet.margin, 2.64, 0.01) && q.zone === 'score' && q.cellRest && near(q.cellRest.s, -10.82, 0.01) && near(q.cellRest.t, 1.4, 0.01) && q.cross.entryDeg > M.farSideNeedDeg() && M.evalShot(M.makeCtx(p85, 1), s85.sweet.lo - 2).zone === 'highRim' && M.evalShot(M.makeCtx(p85, 1), s85.sweet.hi + 2).zone === 'lowRim', [s85.windows, q.zone, q.cellRest]); }
  ok('every crossed shot in a scan has a finite clearance (no Infinity)', (() => { let n = 0, bad = 0; for (const st of [0, 1]) for (let y = 7.4; y <= 37.5; y += 1.7) { const c = M.makeCtx(P({ robotY: y }), st); for (let r = 0; r <= 6000; r += 50) { const e = M.evalShot(c, r); if (e.crossed) { n++; if (!Number.isFinite(e.gap)) bad++; } } } return n > 1000 && bad === 0; })());
}

// ---------- 8. Launcher travel (hood arc) in the trace ----------
{
  const p = P();
  const shot = M.simulateShot(p, 0, 4000);
  const T = shot.trace[14][0];
  ok('hood arc: trace starts at the launcher entry (midtake end) at t = 0', near(shot.trace[0][0], 0, 1e-12) && near(shot.trace[0][1], p.robotY + CAD.shooter.entry[0], 0.002) && near(shot.trace[0][2], CAD.shooter.entry[1], 0.002), shot.trace[0]);
  ok('hood arc: arc ends exactly at the Launch Ramp exit', near(shot.trace[14][1], p.robotY + CAD.shooter.exit[0], 0.002) && near(shot.trace[14][2], CAD.shooter.exit[1], 0.002), shot.trace[14]);
  ok('hood arc: short in-launcher time (2..30 ms)', T > 0.002 && T < 0.03, T);
  const len = CAD.shooter.ballR * (CAD.shooter.rampToDeg - CAD.shooter.rampFromDeg) * D2R;
  ok('hood arc length = r x 75 deg = 3.355 in', near(len, 3.355, 0.002), len);
  ok('hood arc time matches length / (0.9 rim)', near(T, len / (0.9 * 2 * Math.PI / 60 * 4000 * CAD.shooter.drumR), 2e-4), T);
  ok('flight time is arc time + flight; trace is monotone in time', shot.flightTime > T + 0.2 && shot.trace.every((q, i, a) => i === 0 || q[0] >= a[i - 1][0] - 1e-9), shot.flightTime);
  // The hood rack setting does not move the launcher: the Launch Ramp exit is the same at every hood angle
  {
    const p60 = P({ hoodAngle: 60 }), s60 = M.simulateShot(p60, 0, 4000);
    ok('hood 60 deg: launcher arc ends at the same Launch Ramp exit (F 4.681, z 12.028) and leaves at 75.0 deg', near(s60.trace[14][1], p60.robotY + p60.launchForward, 0.002) && near(s60.trace[14][2], p60.launchHeight, 0.002) && near(p60.launchForward, 4.6807, 0.001) && near(p60.launchHeight, 12.0276, 0.001) && s60.trace[14][0] === shot.trace[14][0] && s60.margin === shot.margin, s60.trace[14]);
  }
}

// ---------- 9. Motor kinematics ----------
{
  const p = P();
  const d = M.driveKin(p);
  ok('drive: 435 rpm x 16/60 = 116 wheel rpm', near(d.wheelRpm[0], 116, 1e-9), d.wheelRpm[0]);
  const v = 2 * Math.PI / 60 * 116 * (52 / 25.4);
  ok('drive: ground speed = 24.9 in/s with the CAD belt ratio', near(d.speed, v, 1e-9) && Math.abs(d.speed - 24.86) < 0.05, d.speed);
  ok('drive: 1620 rpm CAD motors would give 92.5 in/s', Math.abs((() => { const q = P({ fl: 1620, fr: 1620, bl: 1620, br: 1620 }); return M.driveKin(q).speed; })() - 92.5) < 0.3);
  ok('drive: 1:1 direct gives 93.2 in/s at 435 rpm', Math.abs(M.driveKin(P({ driveRatio: 1 })).speed - 93.17) < 0.1, M.driveKin(P({ driveRatio: 1 })).speed);
  ok('drive: locked motors have no yaw drift', near(d.yawRate, 0, 1e-12));
  ok('drive: left/right mismatch produces yaw rate', Math.abs(M.driveKin(P({ fl: 0, bl: 0 })).yawRate) > 0.5, M.driveKin(P({ fl: 0, bl: 0 })).yawRate);
  const m = M.midtakeKin(p);
  ok('midtake: 312 rpm -> driven 1.26 in roller surface 20.6 in/s', Math.abs(m.surface - 2 * Math.PI / 60 * 312 * 0.63) < 1e-9 && Math.abs(m.surface - 20.58) < 0.05, m.surface);
  ok('midtake: ball speed = surface x slip (0.75)', near(m.ballSpeed, m.surface * 0.75, 1e-9));
  ok('midtake: path length 17..19 in (floor -> belly plate -> Ramp Plate -> chute -> hook -> Launch Ramp entry)', m.pathLen > 17 && m.pathLen < 19, m.pathLen);
  ok('midtake: transit time = path / ball speed', near(m.transit, m.pathLen / m.ballSpeed, 1e-9), m.transit);
  ok('midtake: 0 rpm does not move balls', M.midtakeKin(P({ intake: 0 })).moving === false && M.midtakeKin(P({ intake: 0 })).ballSpeed === 0);
  ok('midtake: 6000 rpm (bare motor) moves much faster', M.midtakeKin(P({ intake: 6000 })).ballSpeed > 18 * m.ballSpeed);
  const pa = M.pathAt(0), pb = M.pathAt(M.midtakePath().length), pm = M.pathAt(M.midtakePath().length / 2);
  ok('midtake path starts at the pickup on the floor and ends at the Launch Ramp entry', near(pa[0], 10.60, 1e-9) && near(pa[1], 1.40, 1e-9) && near(pb[0], CAD.shooter.entry[0], 0.002) && near(pb[1], CAD.shooter.entry[1], 0.002), [pa, pb]);
  ok('midtake path midpoint is on the chute', pm[0] > -1 && pm[0] < 8 && pm[1] > 1 && pm[1] < 11, pm);
}

// ---------- 12. Launcher run (up-close physics) ----------
{
  const p = P({ shooter: 4000 });
  const r = M.launcherRun(p), li = M.launchInfo(p, 4000);
  ok('launcher: exit speed = flight-model exit speed (grip x drum rim)', near(r.vExit, li.v0 / INCH_M, 1e-9) && near(r.vRim, li.vfw / INCH_M, 1e-9), [r.vExit, li.v0 / INCH_M]);
  ok('launcher: chain runs from straight below the shaft (-90 deg) to the Launch Ramp exit face (-15 deg)', near(r.phi0, -Math.PI / 2, 1e-12) && near(r.phi1 * R2D, -15, 1e-9) && near(r.phi1 * R2D, CAD.shooter.rampToDeg, 1e-12));
  ok('launcher: groove arc length = ballR x 75 deg = 3.355 in', near(r.len, CAD.shooter.ballR * (CAD.shooter.rampToDeg - CAD.shooter.rampFromDeg) * D2R, 1e-9) && near(r.len, 3.355, 0.001), r.len);
  ok('launcher: arrival speed = midtake ball speed (~15 in/s at 312 rpm)', near(r.vIn, M.midtakeKin(p).ballSpeed, 1e-9) && r.vIn > 14 && r.vIn < 17, r.vIn);
  ok('launcher: constant acceleration over the Launch Ramp ends at the exit speed', near(Math.sqrt(r.vIn * r.vIn + 2 * r.a * r.len), r.vExit, 1e-9));
  ok('launcher: time on the Launch Ramp = 2 L / (vIn + vExit) ~ 18 ms at 4000 rpm', near(r.T, 2 * r.len / (r.vIn + r.vExit), 1e-12) && r.T > 0.017 && r.T < 0.019, r.T);
  const r0 = M.launcherRun(P({ shooter: 0 }));
  ok('launcher: 0 rpm -> no drive (exit speed 0, time infinite)', r0.vExit === 0 && !Number.isFinite(r0.T));
  ok('launcher: spin at exit = topspin ratio x exit speed / ball radius', near(r.spinExit, Math.abs(p.spin) * r.vExit / (p.ballDia / 2), 1e-9), r.spinExit);
  ok('launcher: acceleration at entry > 15,000 in/s^2 and rises with RPM', r.a > 1.5e4 && M.launcherRun(P({ shooter: 2000 })).a < r.a, r.a);
  ok('launcher: squeeze = drum overlap on the Launch Ramp (0.254 in)', near(r.squeeze, 0.254, 0.005), r.squeeze);
  const ent = [CAD.shooter.flywheelPos[0] + CAD.shooter.ballR * Math.cos(r.phi0), CAD.shooter.flywheelPos[1] + CAD.shooter.ballR * Math.sin(r.phi0)];
  const ext = [CAD.shooter.flywheelPos[0] + CAD.shooter.ballR * Math.cos(r.phi1), CAD.shooter.flywheelPos[1] + CAD.shooter.ballR * Math.sin(r.phi1)];
  ok('launcher: run starts at the Launch Ramp entry and ends at the Launch Ramp exit (launch point)', Math.hypot(ent[0] - CAD.shooter.entry[0], ent[1] - CAD.shooter.entry[1]) < 1e-9 && Math.hypot(ext[0] - p.launchForward, ext[1] - p.launchHeight) < 1e-9);
  const rSlow = M.launcherRun(P({ shooter: 150 }));
  ok('launcher: the drum grips the arriving ball only when its rim is faster (4000 rpm yes, 150 rpm no, 0 rpm no)', r.grips === true && rSlow.grips === false && r0.grips === false, [r.grips, rSlow.grips, r0.grips]);
  const rpmGrip = (M.midtakeKin(p).ballSpeed / p.grip) / ((2 * Math.PI / 60) * CAD.shooter.drumR);
  ok('launcher: grip starts at ~173 rpm at the default 312 rpm intake (ball 15.4 in/s)', M.launcherRun(P({ shooter: Math.ceil(rpmGrip) + 2 })).grips === true && M.launcherRun(P({ shooter: Math.floor(rpmGrip) - 2 })).grips === false && rpmGrip > 165 && rpmGrip < 185, rpmGrip);
}

// ---------- 10. Wiring inventory ----------
{
  ok('6 motors used, 4 drive on Control Hub M0..M3', D.MOTORS.filter((m) => m.group === 'drive').every((m, i) => m.port.hub === 'Control Hub' && m.port.port === 'M' + i));
  ok('midtake on Expansion Hub M0, shooter on Expansion Hub M1', D.PORTS.intake.label === 'EM0' && D.PORTS.shooter.label === 'EM1');
  ok('motor defaults: 4 x 435 drive, 312 intake, shooter solved 0..6000', DEFAULTS.fl === 435 && DEFAULTS.fr === 435 && DEFAULTS.bl === 435 && DEFAULTS.br === 435 && DEFAULTS.intake === 312);
  ok('defaults: robot at 12 in, Launch Ramp 75 deg, original hood 43.3 deg, 25 g ball, 2,450 rpm', DEFAULTS.robotY === 12 && DEFAULTS.launchAngle === 75 && DEFAULTS.hoodAngle === 43.3 && DEFAULTS.ballMass === 0.025 && DEFAULTS.shooter === 2450);
}

// ---------- 11. Solver speed ----------
{
  const p = P();
  M.solveWindow(p, 0); // warm up JIT
  const t0 = Date.now();
  for (let i = 0; i < 10; i++) M.solveWindow(P({ robotY: 20 + i * 0.5 }), 0);
  const ms = (Date.now() - t0) / 10;
  ok('solver is fast enough for live sliders (< 60 ms per solve)', ms < 60, ms.toFixed(1) + ' ms');
  console.log('      solver: ' + ms.toFixed(1) + ' ms per solve');
}

// ---------- 13. CAD cut-in-half drawing (src/cad2d.js) ----------
{
  const C = require('../src/cad2d.js');
  const SHF = [2.205, 12.691];
  const names = ['struct', 'drive', 'midtake', 'shooter', 'hood'];
  const isFlat = (f) => Array.isArray(f) && f.length >= 4 && f.length % 2 === 0 && f.every(Number.isFinite);
  ok('cad2d: five layers, all with visible edges', names.every((l) => C.layers[l] && C.layers[l].vis.length > 0 && C.layers[l].vis.every(isFlat) && C.layers[l].outl.every(isFlat)));
  const rad = (f, fn) => { let m = 0; for (let i = 0; i < f.length; i += 2) m = Math.max(m, fn(f[i], f[i + 1])); return m; };
  let f0 = 1e9, f1 = -1e9, z0 = 1e9, z1 = -1e9, npts = 0;
  for (const l of names) for (const f of C.layers[l].vis.concat(C.layers[l].outl)) for (let i = 0; i < f.length; i += 2) {
    npts++; f0 = Math.min(f0, f[i]); f1 = Math.max(f1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]);
  }
  ok('cad2d: the cut drawing spans the robot (F -6.06..7.97, z -0.02..14.11 in)', Math.abs(f0 + 6.06) < 0.01 && Math.abs(f1 - 7.97) < 0.01 && Math.abs(z0 + 0.02) < 0.01 && Math.abs(z1 - 14.11) < 0.01, [f0, f1, z0, z1]);
  ok('cad2d: compact data (< 45k edge points)', npts > 4000 && npts < 45000, npts);
  // hood layer = hood plates + rack gear + ball-guide rails (the part that turns with the Hood angle slider)
  const rail = [];
  let platePts = 0;
  for (const f of C.layers.hood.vis.concat(C.layers.hood.outl)) {
    let rmin = 1e9, rmax = 0, amin = 1e9, amax = -1e9;
    for (let i = 0; i < f.length; i += 2) {
      const dF = f[i] - SHF[0], dz = f[i + 1] - SHF[1], r = Math.hypot(dF, dz), a = Math.atan2(dz, dF) * R2D;
      rmin = Math.min(rmin, r); rmax = Math.max(rmax, r); amin = Math.min(amin, a); amax = Math.max(amax, a);
      if (r > 2.55 && r < 3.45 && a > -135 && a < -40) platePts++;
    }
    if (rmin > 3.78 && rmax < 4.25 && amin > -100 && amax < -25) rail.push([amin, amax]);
  }
  const angMin = Math.min(...rail.map((a) => a[0])), angMax = Math.max(...rail.map((a) => a[1]));
  ok('cad2d: hood layer has the ball-guide rail arcs', rail.length >= 14 && rail.some((a) => a[0] <= -89.5) && rail.some((a) => a[1] > -46.8 && a[1] < -46.5), rail.length);
  ok('cad2d: rails run from straight below the shaft (-90 deg) to the ORIGINAL hood lip (-46.7 deg; end rounding to -45.0 deg)', angMin >= -90.6 && angMin <= -89.4 && angMax <= -44.5 && angMax >= -45.5 && rail.some((a) => a[1] > -46.8 && a[1] < -46.5), [angMin, angMax]);
  ok('cad2d: hood layer has the hood plate inner arc and rack gear edges (r 2.55..3.45 in)', platePts >= 20 && C.layers.hood.vis.length >= 100, [platePts, C.layers.hood.vis.length]);
  // cut faces: closed section loops of the solids that cross the plane x = 0
  const cutOk = (c) => c && c.closed.every((f) => isFlat(f) && f.length >= 6) && c.open.every(isFlat);
  ok('cad2d: cut faces per fixed layer (closed section loops), none for drive or hood', names.every((l) => l === 'hood' || cutOk(C.cut[l])) && ['struct', 'midtake', 'shooter'].every((l) => C.cut[l].closed.length > 0) && !C.cut.hood, names.map((l) => C.cut[l] ? C.cut[l].closed.length : 0));
  const rmaxes = C.cut.shooter.closed.map((f) => rad(f, (x, y) => Math.hypot(x - SHF[0], y - SHF[1])));
  ok('cad2d: the cut goes through the drum: hub r 1.10 in, Body1 lugs r 1.30 in, Body2 rim r 1.417 in', rmaxes.some((r) => Math.abs(r - 1.102) < 0.01) && rmaxes.some((r) => Math.abs(r - 1.30) < 0.01) && rmaxes.some((r) => Math.abs(r - 1.417) < 0.01), rmaxes.filter((r) => r > 1.0 && r < 1.5));
  const cmax = C.cut.shooter.closed.reduce((m, f) => Math.max(m, rad(f, (x, y) => Math.hypot(x - SHF[0], y - SHF[1]))), 0);
  ok('cad2d: the cut also crosses the launcher plate and guides out to r 6.23 in', cmax > 6.2 && cmax < 6.25, cmax);
  // the midtake cut: the ramp plate and Simba's Wheel centre rollers
  ok('cad2d: midtake cut loops exist (ramp plate + centre rollers)', C.cut.midtake.closed.length >= 6, C.cut.midtake.closed.length);
  // ---- QA: the drawing is the ORIGINAL CAD, nothing dropped, the root-level Launch Ramp / Hood Lock are in the data ----
  ok('cad2d QA: drawing from the original CAD (Master Assembly (1).before-hood-fix.step): 541 solids, 113 kept, hood rest angle 43.3 deg', C.meta.qa && C.meta.qa.file === 'Master Assembly (1).before-hood-fix.step' && C.meta.qa.solids === 541 && C.meta.qa.kept === 113 && /before-hood-fix/.test(C.meta.source) && Math.abs(C.hoodAngle - 43.3) < 1e-9, [C.meta.qa && C.meta.qa.file, C.meta.qa && C.meta.qa.solids, C.meta.qa && C.meta.qa.kept, C.hoodAngle]);
  const QP = (C.meta.qa && C.meta.qa.parts) || [];
  ok('cad2d QA: all 113 kept solids are in meta.qa.parts (bounding box, volume, layer)', QP.length === 113 && QP.every((q) => q.length === 6 && q.slice(0, 4).every(Number.isFinite) && q[4] > 0 && [...names, 'guide'].includes(q[5])), QP.length);
  ok('cad2d QA: root-level "Launch Ramp (print)" is in the part list (shooter layer, F 1.98..6.40, z 8.35..11.77, 46,091 mm3)', QP.some((q) => q[5] === 'shooter' && Math.abs(q[0] - 1.977) < 0.01 && Math.abs(q[1] - 6.403) < 0.01 && Math.abs(q[2] - 8.345) < 0.01 && Math.abs(q[3] - 11.774) < 0.01 && Math.abs(q[4] - 46091) < 60), QP.filter((q) => q[5] === 'shooter' && q[4] > 20000));
  ok('cad2d QA: root-level "Hood Lock (print)" is in the part list (shooter layer, F 2.97..3.99, z 9.91..12.19)', QP.some((q) => q[5] === 'shooter' && Math.abs(q[0] - 2.972) < 0.01 && Math.abs(q[1] - 3.986) < 0.01 && Math.abs(q[2] - 9.909) < 0.01 && Math.abs(q[3] - 12.193) < 0.01), QP.filter((q) => q[5] === 'shooter' && q[0] > 2.9 && q[1] < 4.0));
  // the Launch Ramp section is in the cut drawing: a closed shooter loop with the ramp box and area > 1 in2 (1.94 in2)
  const loopBox = (f) => { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < f.length; i += 2) { a0 = Math.min(a0, f[i]); a1 = Math.max(a1, f[i]); b0 = Math.min(b0, f[i + 1]); b1 = Math.max(b1, f[i + 1]); } return [a0, a1, b0, b1]; };
  const loopArea = (f) => { let a = 0; const n = f.length / 2; for (let i = 0; i < n; i++) a += f[2 * i] * f[(2 * i + 3) % f.length] - f[(2 * i + 2) % f.length] * f[2 * i + 1]; return Math.abs(a) / 2; };
  const rampLoops = C.cut.shooter.closed.map((f) => ({ b: loopBox(f), a: loopArea(f) })).filter((l) => l.b[0] > 1.9 && l.b[1] < 6.5 && l.b[2] > 8.3 && l.b[3] < 11.85 && l.a > 1);
  ok('cad2d QA: the Launch Ramp section is in the cut drawing (closed shooter loop F 1.98..6.40, z 8.34..11.65, area 1.94 in2)', rampLoops.length === 1 && Math.abs(rampLoops[0].b[0] - 1.977) < 0.01 && Math.abs(rampLoops[0].b[1] - 6.403) < 0.01 && Math.abs(rampLoops[0].b[2] - 8.34) < 0.02 && Math.abs(rampLoops[0].a - 1.938) < 0.05, rampLoops);
  let inRamp = 0; for (const f of C.layers.shooter.vis) for (let i = 0; i < f.length; i += 2) if (f[i] > 1.98 && f[i] < 6.40 && f[i + 1] > 8.35 && f[i + 1] < 11.77) inRamp++;
  ok('cad2d QA: the Launch Ramp edges are drawn in the fixed shooter layer (> 100 points inside its box, 555 in the CAD)', inRamp > 100, inRamp);
}

// ---------- 14. Animation shot (simulateShot) vs solver shot (evalShot) ----------
// The up-close animation uses simulateShot (1 ms trace) and the solver uses evalShot (3 ms).  Both must agree on
// score/miss at every robot position, including 25.9 .. 29.2 in where the launch point sits inside the slab of
// the mouth-plane line and 27 .. 31 in where the ball drops into the mouth from above.  Only a shot within
// 0.05 in of the rim (knife edge, time step noise) may differ.
{
  const ys = [7.4, 9, 12, 15, 20, 24, 25.5, 25.9, 26, 27, 28, 29, 29.2, 30, 34, 36, 40, 44];
  let n = 0, real = 0, knife = 0;
  for (const y of ys) {
    const p = P({ robotY: y }), c = M.makeCtx(p, 0);
    for (let rpm = 1800; rpm <= 3200; rpm += 40) {
      n++;
      const a = M.evalShot(c, rpm), b = M.simulateShot(p, 0, rpm);
      if ((a.zone === 'score') !== (b.zone === 'score')) {
        if (Math.max(Math.abs(a.margin), Math.abs(b.margin)) < 0.05) knife++; else real++;
      }
    }
  }
  ok('simulateShot (animation) and evalShot (solver) agree on score/miss at every robot position (' + n + ' shots; only knife-edge margins < 0.05 in may differ)', real === 0 && n >= 640, { n, real, knife });
  ok('far drop-in shots score in the animation too: 27, 28, 30 and 31 in at the solved best rpm', [27, 28, 30, 31].every((y) => { const w = M.solveWindow(P({ robotY: y }), 0); return w.sweet && M.simulateShot(P({ robotY: y }), 0, w.sweet.mid).zone === 'score'; }));
}

// ---------- 15. Solver RPM windows vs a 1 rpm scan ----------
// The solver scans every 20 rpm and refines each local maximum, so a narrow window cannot hide.  Check on a
// 0.5 in grid (7.4 .. 34.9 in) and again from 36 to 44.4 in: every integer rpm that scores in evalShot lies in a
// solver window (+/- 1 rpm), every window midpoint scores, and the edges of windows wider than 1.5 rpm miss.
{
  const ys = [];
  for (let y = 7.4; y <= 34.9; y += 0.5) ys.push(+y.toFixed(1));
  for (let y = 36; y <= 44.4; y += 2) ys.push(y);
  let rows = 0, scoring = 0, uncovered = 0, falseWin = 0;
  for (const y of ys) {
    const p = P({ robotY: y }), c = M.makeCtx(p, 0), w = M.solveWindow(p, 0);
    rows++;
    for (let r = 2000; r <= 3300; r++) {
      const sc = M.evalShot(c, r).zone === 'score';
      if (sc) { scoring++; if (!w.windows.some((q) => r >= q.lo - 1 && r <= q.hi + 1)) uncovered++; }
    }
    for (const q of w.windows) {
      if (M.evalShot(c, (q.lo + q.hi) / 2).zone !== 'score') falseWin++;
      if (q.hi - q.lo > 1.5 && (M.evalShot(c, q.lo - 1).zone === 'score' || M.evalShot(c, q.hi + 1).zone === 'score')) falseWin++;
    }
  }
  ok('solver windows cover every scoring 1 rpm point on the 0.5 in grid (7.4 .. 34.9 in) and 36 .. 44.4 in (' + rows + ' positions, ' + scoring + ' scoring rpm values; no uncovered rpm, no false window)', uncovered === 0 && falseWin === 0 && scoring > 1000, { rows, scoring, uncovered, falseWin });
}

console.log('\n' + passed + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
