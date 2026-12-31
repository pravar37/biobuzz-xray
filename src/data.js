// BIOBUZZ X-Ray Shooter Lab — dimensions and defaults.
// Sources: BIOBUZZ Competition Manual TU15 (manual.pdf) and the team's robot CAD (Master Assembly (1).step).
// Field-frame units: inches, seconds, degrees. Robot frame: F = forward from wheel-base centre (in), z = up (in).
const BIO_DATA = (() => {
  const INCH_M = 0.0254;
  const G0 = 9.80665;
  const D2R = Math.PI / 180;
  const R2D = 180 / Math.PI;

  // ---- BIOBUZZ manual (TU15) ----
  const MANUAL = {
    field: 144,                 // 9.2  FIELD approx 144 in x 144 in
    tile: 24,                   // 9.2  TILES approx 24 x 24 x 0.59 in (nominal)
    // 9.6.1 Frame: 49.46 in wide, 38.95 in deep, pivot axis 43.95 in above TILES
    pivotY: 72, pivotZ: 43.95,
    frameBaseY0: 52.53, frameBaseY1: 91.47,   // field CAD top view (same as sim.js; 38.94 in deep)
    // 9.6.2 / Fig 9-9: two CELLS 18.8 in apart; gap 18.84, cell depth 12.04, span 42.91
    gap: 18.84, cellDepth: 12.04, hiveSpan: 42.91,
    // 9.6.2 / Fig 9-11: opening approx 20 in wide x 14 in tall x 12 in deep; shoulder at 7.61 in
    openW: 20, openH: 14, shoulder: 7.61,
    // Fig 9-10: opening top 65.6 in, opening bottom 53.5 in, bottom of HIVE 30.6 in, 30 deg tilt
    openTop: 65.6, openBottom: 53.5, hiveBottom: 30.6, tiltLabel: 30,
    hiveX: { red: 59.26, blue: 84.76 },   // field CAD top view: 25.5 in centre to centre (Fig 9-10)
    wall: 1.33,                 // field CAD: inside face of wall panel (same as sim.js)
    // 9.8: POLLEN 2.8 in (7.1 cm) Gopher ResisDent polyethylene balls; NECTAR 3.6 in
    pollenDia: 2.8, nectarDia: 3.6,
    preload: 4,                 // 10.3.1: 4 POLLEN pre-loaded in each ROBOT
    pointsTip: 20, pointsCell: 2, // Table 10-2: HIVE TIP 20; POLLEN/NECTAR left in CELL 2 each
    robotCube: 18,              // R102: STARTING CONFIGURATION fits an 18 in cube
    maxMotors: 8, maxServos: 8, // R503
    // scoring rule notes used in the UI
    note: 'Manual dimensions are nominal (+/- 1 in, 9.1).',
  };

  // ---- Robot CAD (Master Assembly (1).step, mm converted to inches) ----
  // The CAD is built in millimetres: +z up, the robot front is -y, wheel-base centre at (0,0).
  // Offsets below are converted to the app frame: F (forward, +) = -y_cad / 25.4, z = (z_cad + 10.2) / 25.4.
  // (z_cad = -10.2 mm is the bottom of the 32 mm omni wheels of the two odo pods, the lowest CAD point.)
  const CAD = {
    length: 14.12, width: 13.71, height: 14.11,   // STEP extents: F -6.06 .. 8.06, x +/-6.86, z 0 .. 14.11 in
    front: 8.06, back: 6.06,                      // from wheel-base centre: front = M4 button at F 8.06 (plates end at 7.95), back = F -6.06
    wheelDia: 104 / 25.4, wheelBaseHalf: 94 / 25.4, // 104 mm mecanum wheels at y = +/-94 mm  ->  F = +/-3.70 in
    wheelRadius: 52 / 25.4,
    wheelPos: [3.70, 2.45],                       // mecanum axle (STEP circles at F 3.70, z 2.45; side plates r 1.90 in)
    // Drivetrain: 4x Yellowjacket (1620 rpm in CAD; team runs 435 rpm) -> 16T -> 60T on wheel
    drive: { motorPulleyTeeth: 16, wheelPulleyTeeth: 60, cadMotorRpm: 1620, motorPos: [[0.78, 1.64], [-0.78, 1.64]], motorSize: [1.45, 1.46] },
    // Chassis (STEP "DT & Intake Assembly <1>"): the POLLEN enters through the open front of the centre tunnel
    // (between the inner side plates and the front wedges, under the wheel axles).
    chassis: {
      x0: -6.06, x1: 7.95, z0: 0.80, z1: 7.51,     // inner side plates (|x| 4.25 .. 4.38 in): F -6.06 .. 7.95, z 0.80 .. 7.51 in
      inner: { x: 4.25, nose: [7.92, 4.93], noseTop: [6.11, 7.45] },
      outer: { x: 6.58, thick: 0.19, F0: -6.06, F1: 7.85, zTop: 4.65, noseArc: [10.32, 2.53, 2.968, 146.3] },  // "Left/Right Outer Plate"
      belly: { F0: -6.06, F1: 7.35, z0: 0.67, z1: 0.80 },    // "Part 19" belly plate: the tunnel floor, 0.80 in above the floor
      wedge: { F0: 6.06, F1: 7.35, z0: 0.80, z1: 3.13 },     // "Left/Right Wedge" front corner blocks (x 4.25 .. 6.58 in), top cut by the arc see wedgeArc
      wedgeArc: { F: 6.41, z: 4.18, r: 1.102, a0: -107.9, a1: -80.6 },   // relief arc about the station-1 roller: (6.07, 3.13) -> (6.59, 3.09)
      // "Left/Right Inner Wedge" (x 1.57 .. 4.25 in, F 2.27 .. 6.06 in, z 0.80 .. 3.71 in): tunnel side guides beside the Ramp Plate
      pods: { pos: [-2.75, 0.62], r: 0.63 },                 // 2 x "GB 32mm Omni Wheel" odo pods: the only CAD parts that touch the floor (bottom z -0.01)
    },
    // Midtake (STEP): the POLLEN goes IN under the front of the robot, through the centre tunnel:
    //   floor -> belly plate "Part 19" (top z 0.80, front edge F 7.35) -> flat to the valley at F 5.35
    //   -> up the "Ramp Plate" top face (5.10, 0.80) -> (2.42, 1.80), 20.5 deg
    //   -> curved chute "Left/Right Ramp" (two walls at x = +/-34 .. 36 mm, 0.078 in thick):
    //        lower arc r 8.903 about (6.403, 9.897)  -113.2 .. -141.6 deg: (2.894, 1.717) -> (-0.574, 4.362)
    //        upper arc r 3.268 about (1.988, 6.395)  -141.6 .. -180 deg:   wraps Simba station 4 -> (-1.280, 6.395)
    //      the POLLEN (r 1.40 in) rides on the chute floor and is pinched against the Simba's Wheel rollers of
    //      stations 2, 3 and 4 (2.03 in gap vs 2.80 in ball).
    //   -> straight up at F 0.12 through the turret deck hole (r 2.20 in about F 0) -> up the back of the shooter
    //   -> "Left/Right Ball Guide" hook (strip r 0.787 .. 1.170 about (2.205, 7.731), 180 .. 90 deg): the POLLEN
    //      rides on its outside up to straight below the flywheel shaft (hood entry, see shooter).
    // Simba's Wheel rollers: 14 instances in 4 stations: station 1 r 0.79 in (40 mm) at (6.41, 4.18); stations 2..4
    // r 0.63 in (32 mm) at (4.47, 4.52), (3.07, 5.25), (1.99, 6.39).  Drive: bare 6000 rpm motor at (-0.97, 3.13)
    // -> 20T pulley (-0.92, 3.18) -> 155T 2M belt -> 60T pulley (r 0.77 in) on station 3 (3.07, 5.25).
    midtake: (() => {
      const R = MANUAL.pollenDia / 2;                        // POLLEN radius 1.40 in
      const rollerStations = [[6.41, 4.18, 0.79], [4.47, 4.52, 0.63], [3.07, 5.25, 0.63], [1.99, 6.39, 0.63]];  // [F, z, r]
      const belly = { F0: 7.35, z: 0.80 };
      const plate = { F0: 5.10, z0: 0.80, F1: 2.42, z1: 1.80, thick: 0.10 };
      const chute = [
        { F: 6.403, z: 9.897, r: 8.903, a0: -113.2, a1: -141.6 },
        { F: 1.988, z: 6.395, r: 3.268, a0: -141.6, a1: -180 },
      ];
      const hook = { F: 2.205, z: 7.731, rIn: 0.787, rOut: 1.170, a0: 180, a1: 90 };
      const rail = { F: 2.205, z: 12.691, r: 3.801, a0: -90, a1: -46.7 };   // "Left/Right Ball Guide" rails of the ORIGINAL CAD (to the hood lip at -46.7 deg)
      const rCradle = 2.563;                                 // Launch Ramp groove: POLLEN-centre radius about the shaft (STEP)
      const xEdge = 11.67 / 25.4;                            // |x| of the ball-guide strip inner edge
      const rEdge = Math.sqrt(R * R - xEdge * xEdge);        // 1.322 in: ball-centre offset from a guide edge
      const rc = rail.r - rEdge;                             // 2.479 in: POLLEN-centre radius about the shaft on the rails
      const rHook = (rail.z - rc) - hook.z;                  // 2.481 in: POLLEN-centre radius about (2.205, 7.731) on the hook
      const rTip = rHook - hook.rOut;                        // 1.311 in: POLLEN-centre pivot about the hook tip corner
      const tipF = hook.F - hook.rOut, tipZ = hook.z;
      // ---- POLLEN-centre path built from those CAD faces ----
      const P = [];
      const push = (F, z) => { const q = [+F.toFixed(3), +z.toFixed(3)], l = P[P.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.004) P.push(q); };
      const pushArc = (cF, cz, r, a0, a1, n) => {
        for (let i = 0; i <= n; i++) {
          const a = (a0 + (a1 - a0) * i / n) * D2R, l = P[P.length - 1], F = cF + r * Math.cos(a), z = cz + r * Math.sin(a);
          if (i === 0 && l && Math.hypot(F - l[0], z - l[1]) < 0.02) continue;       // joins the previous arc
          push(F, z);
        }
      };
      push(10.60, R);                                                              // on the floor in front of the robot
      const aCurb = Math.asin((R - belly.z) / R) * R2D;                            // 25.4 deg: touches the belly plate front edge
      const Fc = belly.F0 + Math.sqrt(R * R - (R - belly.z) * (R - belly.z));      // 8.615 in: on the floor against the belly plate front edge
      for (const f of [1 / 3, 2 / 3]) push(10.60 + f * (Fc - 10.60), R);
      push(Fc, R);
      pushArc(belly.F0, belly.z, R, aCurb, 90, 4);                                 // rolls up onto the belly plate (centre z 2.20)
      const sl = (plate.z1 - plate.z0) / (plate.F0 - plate.F1), aP = Math.atan(sl), nx = Math.sin(aP), nz = Math.cos(aP);
      const Fv = plate.F0 + R * nx - (R - R * nz) / sl;                            // 5.35 in: valley on the belly, up the Ramp Plate
      for (let F = belly.F0 - 0.5; F > Fv; F -= 0.5) push(F, belly.z + R);         // belly plate, between the front edge and the valley
      push(Fv, belly.z + R);
      const c2 = chute[0], c1 = chute[1];
      // Ramp Plate -> chute join (STEP): the chute strip's lower end face (angle c2.a0) stands 0.0865 in proud of the
      // plate top face.  Its inner corner K = (2.896, 1.715) is the first point that stops the POLLEN: the centre
      // climbs the plate line (distance R from the top face), touches K at C1 = (3.807, 2.777), rolls on r = R about
      // K, and joins the chute centre arc (r c2.r - R) at the tangent point (3.447, 3.001) on the radial line through K.
      const aJ = c2.a0 * D2R, kF = c2.F + c2.r * Math.cos(aJ), kZ = c2.z + c2.r * Math.sin(aJ);
      const pax = -Math.cos(aP), paz = Math.sin(aP);                               // up-plate unit vector
      const dF = kF - Fv, dz = kZ - (belly.z + R), bq = dF * pax + dz * paz;
      const uK = bq - Math.sqrt(bq * bq - (dF * dF + dz * dz - R * R));            // 1.64 in along the plate to first contact
      for (const f of [0.333, 0.667]) push(Fv + f * uK * pax, belly.z + R + f * uK * paz);
      const cF = Fv + uK * pax, cz = belly.z + R + uK * paz;                       // C1 = (3.807, 2.777)
      push(cF, cz);
      pushArc(kF, kZ, R, Math.atan2(cz - kZ, cF - kF) * R2D, c2.a0 + 180, 2);     // rolls over the strip corner K
      pushArc(c2.F, c2.z, c2.r - R, c2.a0, c2.a1, 6);                              // chute floor, lower arc (squeezed by stations 2, 3)
      pushArc(c1.F, c1.z, c1.r - R, c1.a0, c1.a1, 4);                              // chute floor, upper arc (squeezed by station 4)
      const upF = P[P.length - 1][0];
      const zTip = tipZ - Math.sqrt(rTip * rTip - (tipF - upF) * (tipF - upF));    // 6.79 in: touches the hook tip corner
      const aTip = 180 + Math.atan2(tipZ - zTip, tipF - upF) * R2D;                 // 226 deg: pivot about the tip corner
      push(upF, zTip);
      pushArc(tipF, tipZ, rTip, aTip, 180, 3);                                     // around the hook tip
      pushArc(hook.F, hook.z, rHook, 180, 90, 6);                                  // outside of the hook up to straight below the shaft
      push(rail.F, rail.z - rCradle);                                              // launcher entry = Launch Ramp, straight below the shaft (= CAD.shooter.entry)
      return {
        rollerStations,
        rollerDia: 2 * rollerStations[2][2],          // driven roller (station 3): 32 mm Simba's Wheel, r 0.63 in
        motorPos: [-0.97, 3.13], motorDia: [1.28, 1.23],
        motorCadRpm: 6000,                            // CAD part: "6000rpm Motor - Bare (GB)"; team motor is 312 rpm geared
        // Team setting: the midtake runs 1:1 (312 rpm at the driven roller).  The CAD belt is a 155T 2M belt on a 20T
        // motor pulley and a 60T pulley on station 3 (3:1); the app keeps the team 1:1 speed, not the CAD 3:1.
        belt: { motorPulley: [-0.92, 3.18], motorR: 0.266, station: 2, rollerR: 0.767, teeth: 155, motorTeeth: 20, rollerTeeth: 60 },
        belly, plate, chute, hook, rail, xEdge, rc, rCradle, rHook, rTip,
        ballPath: P,                                  // POLLEN-centre path: floor -> belly -> Ramp Plate -> chute -> deck hole -> hook -> Launch Ramp entry
      };
    })(),
    // Shooter: the ORIGINAL robot CAD (Master Assembly (1).before-hood-fix.step), no CAD fix.  One 60 mm steel flywheel
    // and the printed drum ("Body1"/"Body2": Body2 = 72 mm outer drum r 1.417 in, Body1 = 66 mm hub with lugs to 1.30 in)
    // on one shaft, the rack-adjustable hood at its original position, the ball guides, and the printed LAUNCH RAMP:
    //   - "Launch Ramp (print)" is a root-level solid of the assembly (NOT inside the "Shooter Asmb" product, so a part
    //     list made from product names does not show it): lat -1.024..1.024 in, F 1.98..6.40 in, z 8.35..11.77 in,
    //     46,091 mm3.  Its torus groove (R 2.567, tube 1.398 about (2.205, 12.685)) holds the POLLEN at 2.563 in from
    //     the shaft, from straight below (-90 deg) to its exit face: the plane through (6.003, 11.667) at -15 deg.
    //     The POLLEN leaves there at 75.0 deg up, from (4.681, 12.028) in, with the hood at ANY angle (43.3, 56.3, ...).
    //   - On the ramp the 72 mm drum (r 1.417) presses the POLLEN 0.254 in (1.417 + 1.40 - 2.563).  The POLLEN clears the
    //     ball guides by 0.16 in, the hood plates by 0.25 in, the rack gear by 0.02 in (STEP solid distances).
    //   - The ball guides (rails r 3.801..4.173 in; scoop torus R 2.756, tube 1.417 → POLLEN centre 2.774 in from the
    //     shaft) only graze the 72 mm drum (0.043 in): the guides hold the POLLEN, the Launch Ramp drives it.  The hood /
    //     rail ends do not set the launch in the original robot.  (The first app version used a rail-edge estimate of
    //     2.4785 in for the guide cradle; that was not the STEP scoop.)
    //   - Original hood: rail ends and hood lip at -46.7 deg about the shaft (hood angle 43.3 deg).  The Hood Rack Gear
    //     can turn the hood (40 .. 70 deg); in the app this moves the hood drawing only.  Hood Lock (root-level solid):
    //     at the original hood it sits in a rack tooth gap with 0.45 mm (0.018 in) clearance (STEP common volume).  The
    //     rack teeth are 6 deg apart toward larger hood angles: clear again at +6, +12, +18 and +24 deg.  Between the
    //     gaps the lock overlaps the teeth (0.45 mm3 at 1 deg, 8 .. 15 mm3 at 2 .. 4 deg from a gap).  Turning the hood
    //     below 43.3 deg overlaps the teeth at once.  Take the Hood Lock out before turning the hood.
    // Frame: F = -y (front), z up.  Shaft: (2.205, 12.691) in.
    shooter: (() => {
      const R = MANUAL.pollenDia / 2;
      const fw = [2.205, 12.691];          // shaft axis (STEP): flywheel, 20T pulley, drum and hood arcs share it
      const rDrum = 1.417;                 // printed drum "Body2" on the shaft, 72 mm dia
      const rSteel = 30 / 25.4;            // goBILDA 60 mm steel flywheel next to the drum
      const rRail = 3.801;                 // ball-guide rail inner arc about the shaft (STEP circle)
      const rHood = 3.736;                 // hood inner arc about the shaft (STEP circle)
      const xEdge = 11.67 / 25.4;          // ball-guide rail inner edge, |x| (STEP)
      const rcGuide = 2.774;               // POLLEN-centre radius in the ball-guide scoop (STEP torus R 2.756, tube 1.417: 2.756 + 0.017)
      const rCradle = 2.563;               // Launch Ramp groove: POLLEN-centre radius about the shaft (STEP torus R 2.567, tube 1.398)
      const fromDeg = -90, toDeg = -15;    // Launch Ramp groove: straight below the shaft -> exit face at -15 deg
      const P = (th) => [fw[0] + rCradle * Math.cos(th), fw[1] + rCradle * Math.sin(th)];
      return {
        flywheelPos: fw, flywheelDia: 2 * rDrum, steelDia: 2 * rSteel, drumR: rDrum, hoodR: rHood, railR: rRail,
        ballR: rCradle, guideR: rcGuide,                       // ballR = on the Launch Ramp; guideR = in the ball-guide scoop
        hoodCadDeg: 43.3, lipDeg: -46.7,                       // original CAD hood: rail ends / hood lip at -46.7 deg
        hoodMinDeg: 40, hoodMaxDeg: 70,                        // hood rack gear setting range (drawing only)
        rampFromDeg: fromDeg, rampToDeg: toDeg,
        motorPos: [-0.12, 13.27], motorSize: [1.27, 1.22],       // 6000 rpm motor body: F -0.76 .. 0.51 in, z 12.66 .. 13.88 in
        entry: P(fromDeg * D2R), exit: P(toDeg * D2R), exitAngle: toDeg + 90,   // ramp entry (2.205, 10.128), exit (4.681, 12.028), 75.0 deg
        squeeze: rDrum - (rCradle - R),                          // drum overlap of the POLLEN on the ramp: 0.254 in
        guideSqueeze: rDrum - (rcGuide - R),                     // drum overlap in the old ball-guide scoop: 0.043 in (graze)
        hoodLockPitchDeg: 6, hoodLockGapIn: 0.0176,              // Hood Lock: rack tooth gaps every 6 deg up; 0.45 mm (0.018 in) clear in a gap, 0.45 .. 15 mm3 overlap between gaps
        motorCadRpm: 6000,
      };
    })(),
    // Turret ring (STEP "Turret Asmb <2>"): 80T herringbone ring gear r 2.42 in, z 7.06 .. 7.51 in; bearing 3.5 in ID
    // (r 1.75 .. 2.00 in), z 7.26 .. 7.51 in; deck "Part 2" (x +/-4.25 in): F -6.06 .. 6.06 in, z 7.26 .. 7.51 in, with a
    // r 2.20 in hole at F 0 for the POLLEN (the chute brings it up at F 0.12).  A half ring "Part 1" (r 1.50 .. 1.844 in,
    // z 7.51 .. 7.57 in, front half F 0 .. 1.84 in) ends at 135.5 deg in a left end face at F -1.05 in, x -1.07 in.  The
    // POLLEN turns round the hook tip 1.33 in from that end corner (ball r 1.40 in): it grazes the ring end by 0.07 in
    // in the CAD position (the STEP has no clearance there).
    turret: {
      z0: 6.58, z1: 7.57, gearZ0: 7.06, gearZ1: 7.51, gearR: 2.42,
      deck: { F0: -6.06, F1: 6.06, xHalf: 4.25, z0: 7.26, z1: 7.51, holeF: 0, holeR: 2.20 },
    },
    // Motor inventory in the CAD (STEP): 4 x Yellowjacket 1620 rpm + 2 x bare 6000 rpm = 6 instances.
    // Team inventory (used): 4 x 435 rpm drive, 1 x 312 rpm intake (can run bare 6000 rpm), 1 x 6000 rpm shooter.
    hiddenInCad: 1,
  };

  // Wiring, same port names as the auto simulator's Wiring tab.
  const PORTS = {
    fl: { hub: 'Control Hub', port: 'M0', label: 'CM0' },
    fr: { hub: 'Control Hub', port: 'M1', label: 'CM1' },
    bl: { hub: 'Control Hub', port: 'M2', label: 'CM2' },
    br: { hub: 'Control Hub', port: 'M3', label: 'CM3' },
    intake: { hub: 'Expansion Hub', port: 'M0', label: 'EM0' },
    shooter: { hub: 'Expansion Hub', port: 'M1', label: 'EM1' },
  };

  const MOTORS = [
    { id: 'fl', name: 'Front left drive', short: 'FL', group: 'drive', max: 435, step: 5, nominal: 435, unit: 'rpm', port: PORTS.fl },
    { id: 'fr', name: 'Front right drive', short: 'FR', group: 'drive', max: 435, step: 5, nominal: 435, unit: 'rpm', port: PORTS.fr },
    { id: 'bl', name: 'Back left drive', short: 'BL', group: 'drive', max: 435, step: 5, nominal: 435, unit: 'rpm', port: PORTS.bl },
    { id: 'br', name: 'Back right drive', short: 'BR', group: 'drive', max: 435, step: 5, nominal: 435, unit: 'rpm', port: PORTS.br },
    { id: 'intake', name: 'Midtake motor', short: 'Midtake', group: 'intake', max: 6000, step: 1, nominal: 312, unit: 'rpm', port: PORTS.intake },
    { id: 'shooter', name: 'Shooter flywheel motor', short: 'Shooter', group: 'shooter', max: 6000, step: 1, nominal: 2450, unit: 'rpm', port: PORTS.shooter },
  ];

  const DEFAULTS = {
    // robot pose on the field (red alliance, shooting from the audience side toward the HIVE at y = 72)
    robotY: 12,                 // robot centre, inches from the audience wall (range 7.4 .. 44.4); the Launch Ramp (75 deg) scores from 7.4 to 31.1 in (state 0)
    // launcher: the POLLEN leaves at the exit face of the Launch Ramp (original CAD): 75.0 deg up from (4.681, 12.028) in,
    // for every hood setting.  p.hoodAngle is the rack setting of the hood drawing (original CAD: 43.3 deg).
    launchForward: CAD.shooter.exit[0],   // release point ahead of the robot centre (in; negative = behind)
    launchHeight: CAD.shooter.exit[1],    // release point height above the floor (in)
    launchAngle: CAD.shooter.exitAngle,   // release angle above horizontal (deg): Launch Ramp exit tangent = 75.0
    hoodAngle: CAD.shooter.hoodCadDeg,    // hood rack setting (deg): original CAD 43.3; moves the hood drawing only
    // motors
    fl: 435, fr: 435, bl: 435, br: 435,
    intake: 312,
    shooter: 2450,              // solved sweet spot for 12 in with the Launch Ramp and a 25 g ball (2,341 .. 2,556 rpm)
    // transmissions
    driveRatio: 16 / 60,        // 16t motor pulley -> 60T wheel pulley (CAD)
    midtakeRatio: 1,            // motor -> 20T -> 155T belt -> 60T on station 3 (team: 1:1)
    feedSlip: 0.75,             // roller surface speed -> ball speed
    rollerDia: CAD.midtake.rollerDia,   // driven "Simba's Wheel" roller (station 3, 32 mm = 1.26 in)
    // flywheel -> ball
    flywheelDia: CAD.shooter.flywheelDia,   // 72 mm printed drum ("Body2") on the flywheel shaft (60 mm steel flywheel beside it)
    grip: 0.60,                 // ball exit speed / drum rim speed (foam ball slip)
    spin: -0.67,                // spin ratio r * omega / v after the launcher: negative = TOPspin.  The drum turns faster
                                // than the ball and drives it on the shaft side, so the ball rolls forward:
                                // r * omega / v = -(1 / grip - 1) = -0.67 (in flight this is a light push down)
    // ball & air
    ballDia: 2.8,               // POLLEN, manual 9.8
    ballMass: 0.025,            // kg: AndyMark POLLEN ball about 25 g (the first version used a 70 g estimate)
    Cd: 0.50,                   // drag coefficient
    ClK: 1.0, ClMax: 0.33,      // |lift coefficient| = min(ClMax, ClK * |spin ratio|)
    rho: 1.225,                 // kg/m^3 air
    gravity: G0,
    // HIVE
    tipThreshold: 8,            // POLLEN in the up CELL that tip the HIVE (same as the auto simulator)
  };

  return { INCH_M, G0, D2R, R2D, MANUAL, CAD, PORTS, MOTORS, DEFAULTS };
})();
if (typeof module !== 'undefined') module.exports = BIO_DATA;
