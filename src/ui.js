// BIOBUZZ X-Ray Shooter Lab — UI: side-view x-ray scene, robot close-up, solver card, controls, animation.
// Built for ONE robot: the launcher, flywheel, hood, midtake and drive come from the CAD (data.js).
// The user sets the flywheel RPM, the hood angle (rack gear, drawing only: the Launch Ramp sets the launch at 75 deg) and the robot's distance from the wall.
(() => {
  'use strict';
  const D = BIO_DATA, M = BIO_MODEL;
  const { MANUAL, CAD, MOTORS, DEFAULTS, INCH_M, R2D, D2R } = D;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
  const SANS = '-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
  const fmt0 = (v) => Math.round(v).toLocaleString('en-US');
  const fmtN = (v) => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(+v.toFixed(3)));
  const sgn = (v, d = 1) => (v >= 0 ? '+' : '-') + Math.abs(v).toFixed(d);
  const SH = CAD.shooter;

  // ============================ parameters ============================
  const p = { ...DEFAULTS };
  const LIMITS = M.robotLimits();
  const HOOD_MIN = SH.hoodMinDeg, HOOD_MAX = SH.hoodMaxDeg;
  // Hood angle (rack setting, deg): turns the hood plates, the rack gear and the ball-guide rail ends about the flywheel
  // shaft in the CAD drawing (ORIGINAL CAD: 43.3 deg, lip at -46.7 deg).  The Launch Ramp sets the launch: the POLLEN
  // leaves at 75.0 deg from (4.681, 12.028) in with every hood setting, so p.launchAngle, p.launchForward and
  // p.launchHeight stay at the Launch Ramp exit.
  function setHood(angle) {
    p.hoodAngle = clamp(Math.round(angle * 10) / 10, HOOD_MIN, HOOD_MAX);
  }
  const SAVE_KEY = 'biobuzz-xray-v5';    // v5: original CAD + Launch Ramp + 25 g ball (v4 saved hood-fix values are not valid)
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { saved = null; }
  if (saved && saved.p) {
    if (Number.isFinite(+saved.p.robotY)) p.robotY = +saved.p.robotY;
    if (Number.isFinite(+saved.p.shooter)) p.shooter = +saved.p.shooter;
    if (Number.isFinite(+saved.p.hoodAngle)) setHood(+saved.p.hoodAngle);
  }
  p.robotY = clamp(p.robotY, LIMITS.min, LIMITS.max);
  p.shooter = clamp(p.shooter, 0, 6000);
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ p: { robotY: p.robotY, shooter: p.shooter, hoodAngle: p.hoodAngle } })); } catch (e) { /* private mode */ } };

  // ============================ simulation state ============================
  const sim = {
    hive: M.newHive(), phi: 0, tip: null, flash: null, spill: [],
    balls: [], feed: false, feedLeft: 0, preload: MANUAL.preload, nextFeed: 0, lastLaunch: -9, t: 0,
  };
  const rb = () => p.ballDia / 2;

  // ============================ cache ============================
  const cache = { pk: '', solve: null, sk: '', shot: null, ak: '', any: true };
  function recompute() {
    const base = [p.launchForward, p.launchHeight, p.launchAngle, p.grip, p.spin, p.flywheelDia, p.ballDia, p.ballMass, p.Cd, p.ClK, p.ClMax, p.rho, p.gravity, sim.hive.state].join('|');
    const pk = p.robotY + '|' + base;
    if (pk !== cache.pk) { cache.pk = pk; cache.solve = M.solveWindow(p, sim.hive.state); }
    // closest allowed robot position: there the mouth's low corner is easiest to reach; if it fails there, no distance works
    if (base !== cache.ak) { cache.ak = base; cache.any = !!M.solveWindow({ ...p, robotY: LIMITS.min }, sim.hive.state).sweet; }
    const sk = pk + '|' + p.shooter;
    if (sk !== cache.sk) { cache.sk = sk; cache.shot = M.simulateShot(p, sim.hive.state, p.shooter); }
  }
  // easiest passable POLLEN-centre point of the open CELL mouth (just inside the lip edge) and the smallest launch
  // angle that reaches it from the closest allowed robot position (same formula for both HIVE states)
  const needPt = () => { const op = M.opening(sim.hive.state, rb()); return [op.A[0] + op.sMin * op.t[0], op.A[1] + op.sMin * op.t[1]]; };
  const needDeg = () => { const q = needPt(); return Math.atan2(q[1] - p.launchHeight, q[0] - (LIMITS.min + p.launchForward)) * R2D; };
  // First visit: start the flywheel at the solved sweet spot for the default distance.
  if (!(saved && saved.p)) {
    const s0 = M.solveWindow(p, 0);
    if (s0.sweet) p.shooter = Math.round(s0.sweet.mid);
  }
  recompute();

  // ============================ DOM helpers ============================
  function lineSeg(g, x0, y0, x1, y1, col, w, dash) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = col; g.lineWidth = w || 1; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]);
  }
  function circ(g, x, y, r, fill, stroke, w, dash) {
    g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = w || 1; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
  }
  function rr(g, x, y, w, h, r, fill, stroke, lw, dash) {
    g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, r));
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
  }
  function label(g, s, x, y, col, size, align, weight, font) {
    g.font = `${weight || 600} ${size || 11}px ${font || SANS}`; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y);
  }
  function pollen(g, x, y, r) {
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#fff8b8'); gr.addColorStop(0.45, '#fde047'); gr.addColorStop(1, '#e0a800');
    g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(70,38,4,.8)'; g.lineWidth = 1; g.stroke();
  }

  // ============================ zone text ============================
  function zoneShort(s) {
    switch (s.zone) { case 'score': return 'SCORES +2'; case 'short': return 'SHORT'; case 'lowRim': return 'LOW RIM'; case 'highRim': return 'HIGH RIM'; case 'long': return 'LONG'; }
    return String(s.zone).toUpperCase();
  }
  function missText(s) {
    switch (s.zone) {
      case 'short': return 'falls short of the CELL';
      case 'lowRim': return 'hits the bottom edge of the mouth';
      case 'highRim': return 'hits the top edge of the mouth';
      case 'long': return 'flies over the CELL';
    }
    return s.zone;
  }

  // ============================ controls ============================
  function buildControls() {
    const m = MOTORS.find((x) => x.id === 'shooter');
    $('shooterRow').innerHTML = `<div class="mrow"><div class="mtop"><span class="port">${m.port.label}</span><span class="mname">Flywheel speed</span><input class="mnum" id="n_shooter" type="number" inputmode="numeric" min="0" max="6000" step="1" aria-label="Flywheel RPM"><span class="unit">rpm</span></div><input type="range" id="s_shooter" min="0" max="6000" step="1" aria-label="Flywheel RPM slider"></div>`;
    const num = $('n_shooter'), sl = $('s_shooter');
    num.oninput = () => { const v = +num.value; if (Number.isFinite(v)) { p.shooter = clamp(v, 0, 6000); sl.value = p.shooter; onParam(); } };
    num.onchange = () => { num.value = fmtN(p.shooter); };
    sl.oninput = () => { p.shooter = +sl.value; if (document.activeElement !== num) num.value = p.shooter; onParam(); };
    const head = $('shooterRow').parentElement.querySelector('.ghead');
    const chip = (txt, fn) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = txt; b.onclick = fn; head.appendChild(b); };
    chip('Solved', () => { if (cache.solve.sweet) { p.shooter = Math.round(cache.solve.sweet.mid); onParam(); } });
    chip('0', () => { p.shooter = 0; onParam(); });

    // Hood angle: the rack gear turns the hood and the ball-guide rail ends about the flywheel shaft (drawing only:
    // the Launch Ramp sets the launch at 75 deg)
    $('hoodRow').innerHTML = `<div class="mrow"><div class="mtop"><span class="port">RACK</span><span class="mname">Hood angle</span><input class="mnum" id="n_hood" type="number" inputmode="decimal" min="${HOOD_MIN}" max="${HOOD_MAX}" step="0.1" aria-label="Hood angle in degrees (rack setting)"><span class="unit">°</span></div><input type="range" id="s_hood" min="${HOOD_MIN}" max="${HOOD_MAX}" step="0.1" aria-label="Hood angle slider"></div>`;
    const hn = $('n_hood'), hs = $('s_hood');
    hn.oninput = () => { const v = +hn.value; if (Number.isFinite(v)) { setHood(v); hs.value = p.hoodAngle; onParam(); } };
    hn.onchange = () => { hn.value = p.hoodAngle.toFixed(1); };
    hs.oninput = () => { setHood(+hs.value); if (document.activeElement !== hn) hn.value = p.hoodAngle.toFixed(1); onParam(); };
    const hhead = $('hoodRow').parentElement.querySelector('.ghead');
    const hchip = (txt, fn) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = txt; b.onclick = fn; hhead.appendChild(b); };
    hchip('CAD ' + SH.hoodCadDeg.toFixed(1) + '°', () => { setHood(SH.hoodCadDeg); hs.value = p.hoodAngle; hn.value = p.hoodAngle.toFixed(1); onParam(); });
    hchip('60°', () => { setHood(60); hs.value = p.hoodAngle; hn.value = p.hoodAngle.toFixed(1); onParam(); });

    $('distRow').innerHTML = `<div class="mrow"><div class="mtop"><span class="port">Y</span><span class="mname">Robot centre from the audience wall</span><input class="tnum" id="n_dist" type="number" inputmode="decimal" min="${LIMITS.min.toFixed(2)}" max="${LIMITS.max.toFixed(2)}" step="0.1" aria-label="Robot centre distance from the audience wall in inches"><span class="unit">in</span></div><input type="range" id="s_dist" min="${LIMITS.min}" max="${LIMITS.max}" step="0.05" aria-label="Robot distance from the audience wall slider"></div>`;
    const dn = $('n_dist'), ds = $('s_dist');
    const setD = (v, fromNum) => {
      if (!Number.isFinite(v)) return;
      p.robotY = clamp(Math.round(v * 100) / 100, LIMITS.min, LIMITS.max); ds.value = p.robotY;
      if (!fromNum && document.activeElement !== dn) dn.value = +p.robotY.toFixed(2);
      onParam();
    };
    dn.oninput = () => setD(+dn.value, true);
    dn.onchange = () => { dn.value = +p.robotY.toFixed(2); };
    ds.oninput = () => setD(+ds.value, false);

    $('distTable').onclick = (e) => {
      const tr = e.target.closest('tr[data-d]'); if (!tr) return;
      const row = tableRows.find((r) => r.d === +tr.dataset.d); if (!row) return;
      p.robotY = row.d;
      if (row.mid != null && !(p.shooter >= row.lo && p.shooter <= row.hi)) p.shooter = Math.round(row.mid);
      onParam();
    };
  }

  // ============================ distance table ============================
  // Flywheel RPM solved for each robot distance (same robot, current open CELL). Tapping a row moves the robot there.
  let tableRows = [], tableKey = '';
  const tableKeyNow = () => sim.hive.state + '|' + p.launchAngle;
  function updateTable() {
    const st = sim.hive.state, host = $('distTable'); if (!host) return;
    tableKey = tableKeyNow(); tableRows = [];
    for (let d = 8; d <= 44; d += 4) {
      const sw = M.solveWindow({ ...p, robotY: d }, st, { step: 40 });
      tableRows.push(sw.sweet ? { d, lo: sw.sweet.lo, hi: sw.sweet.hi, mid: sw.sweet.mid } : { d, lo: null, hi: null, mid: null });
    }
    let h = '<table class="dt"><thead><tr><th>From wall</th><th>Flywheel</th><th>Window</th></tr></thead><tbody>';
    for (const r of tableRows) {
      h += r.mid != null
        ? `<tr data-d="${r.d}"><td>${r.d} in</td><td><b>${fmt0(r.mid)}</b> rpm</td><td>${fmt0(r.lo)}–${fmt0(r.hi)}</td></tr>`
        : `<tr data-d="${r.d}" class="none"><td>${r.d} in</td><td>—</td><td>${st === 1 ? 'far-side mouth faces away' : 'no RPM reaches'}</td></tr>`;
    }
    host.innerHTML = h + '</tbody></table>';
    markTable();
  }
  function markTable() {
    const host = $('distTable'); if (!host) return;
    let best = null, bd = Infinity;
    for (const tr of host.querySelectorAll('tr[data-d]')) { const d = Math.abs(+tr.dataset.d - p.robotY); if (d < bd) { bd = d; best = tr; } }
    for (const tr of host.querySelectorAll('tr[data-d]')) tr.classList.toggle('cur', tr === best);
    $('distHead').textContent = 'Flywheel RPM for each distance · Launch Ramp ' + p.launchAngle.toFixed(1) + '° · open CELL: ' + (sim.hive.state === 0 ? 'audience side (A)' : 'far side (B)');
  }
  function refreshTable() { if (tableKey !== tableKeyNow()) updateTable(); else markTable(); }

  // ============================ docs ============================
  function buildDoc() {
    const g = M.hiveGeometry();
    const S = (g.roofSin).toFixed(3);
    const fw = SH.flywheelPos, R = MANUAL.pollenDia / 2, xEdge = 11.67 / 25.4, MT = CAD.midtake;
    const need = needDeg(), np = needPt(), op1 = M.opening(1, R);
    $('launchDoc').innerHTML = `
      <h4>Release point and launch angle: Launch Ramp exit face (ORIGINAL CAD, hood at ${SH.hoodCadDeg.toFixed(1)}°)</h4>
      <table>
        <tr><td>Flywheel shaft axis (STEP circles of the steel flywheel, 20T pulley, drum and hood): F, z</td><td>${fw[0].toFixed(2)} in, ${fw[1].toFixed(2)} in</td></tr>
        <tr><td>Printed drum on the shaft (“Body2”, 72 mm; “Body1” hub lugs to 1.30 in) · steel flywheel (60 mm)</td><td>⌀ ${SH.flywheelDia.toFixed(2)} in · ⌀ ${SH.steelDia.toFixed(2)} in</td></tr>
        <tr><td>“Launch Ramp (print)”: root-level solid in the STEP (NOT inside the “Shooter Asmb” product): lat −1.02 … 1.02 in, F 1.98 … 6.40 in, z 8.35 … 11.77 in, 46,091 mm³</td><td>drives the POLLEN</td></tr>
        <tr><td>Launch Ramp groove (torus R 2.567, tube 1.398 about (2.205, 12.685)): POLLEN-centre radius about the shaft</td><td>r ${SH.ballR.toFixed(3)} in</td></tr>
        <tr><td>Squeeze against the 72 mm drum: ${SH.drumR.toFixed(3)} − (${SH.ballR.toFixed(3)} − ${R.toFixed(2)})</td><td>${SH.squeeze.toFixed(3)} in</td></tr>
        <tr><td>Launch Ramp groove about the shaft: straight below the shaft to the exit face (plane through (6.003, 11.667), normal at −15°)</td><td>${SH.rampFromDeg.toFixed(0)}° … ${SH.rampToDeg.toFixed(0)}°</td></tr>
        <tr><td>Ball guides (original CAD, rails r ${SH.railR.toFixed(3)} in, ends at ${SH.lipDeg.toFixed(1)}°): POLLEN centre in their scoop r ${SH.guideR.toFixed(3)} in (edge |x| = ${(xEdge * 25.4).toFixed(2)} mm) → drum overlap ${SH.guideSqueeze.toFixed(2)} in (graze only)</td><td>hold the POLLEN</td></tr>
        <tr><td>On the Launch Ramp the POLLEN clears the ball guides by 0.16 in, the hood plates by 0.25 in and the rack gear by 0.02 in (STEP solid distances); hood plates r ${SH.hoodR.toFixed(3)} in</td><td>no contact</td></tr>
        <tr><td>Hood on the rack: original CAD ${SH.hoodCadDeg.toFixed(1)}° (hood plates, rack gear, hood part and rail ends at ${SH.lipDeg.toFixed(1)}°); the Hood angle slider turns the hood drawing from ${HOOD_MIN}° to ${HOOD_MAX}°. Hood Lock: at 43.3° it sits in a rack tooth gap with 0.45 mm (0.018 in) clear; the teeth are 6° apart (next gaps at +6°, +12°, +18°, +24°); between gaps it overlaps the teeth by 0.45 – 15 mm³, so take the Hood Lock out before turning the hood</td><td>drawing only</td></tr>
        <tr><td>Ball-guide hook (one strip with the rails): arcs r ${MT.hook.rIn} … ${MT.hook.rOut} in about (F ${MT.hook.F}, z ${MT.hook.z}), STEP ${MT.hook.a1}° … ${MT.hook.a0}°; the POLLEN comes up the chute at F 0.12 in, through the turret deck hole (r 2.20 in) and rides on the outside of the hook</td><td>POLLEN centre r ${MT.rHook.toFixed(3)} in</td></tr>
        <tr><td><b>Release point</b> (POLLEN centre): exit face of the Launch Ramp, on the r ${SH.ballR.toFixed(2)} in circle about the shaft</td><td><b>${p.launchForward.toFixed(2)} in, ${p.launchHeight.toFixed(2)} in</b></td></tr>
        <tr><td><b>Launch angle</b>: tangent to the Launch Ramp arc at the exit face (−15°)</td><td><b>${p.launchAngle.toFixed(1)}° up</b> for every hood setting</td></tr>
      </table>
      <p>The POLLEN comes in under the front of the robot: floor → belly plate “Part 19” → “Ramp Plate” → “Left/Right Ramp” chute (pinched against the Simba's Wheel rollers) → straight up through the turret deck hole → outside of the “Left/Right Ball Guide” hook to the launcher entry (F ${SH.entry[0].toFixed(2)} in, z ${SH.entry[1].toFixed(2)} in) straight below the shaft. There it is pressed ${SH.squeeze.toFixed(2)} in into the 72 mm drum and driven round the Launch Ramp groove from ${SH.rampFromDeg.toFixed(0)}° to ${SH.rampToDeg.toFixed(0)}°, and leaves through the exit face at ${SH.exitAngle.toFixed(1)}° up. The drum turns faster than the ball and pushes it on the side toward the shaft, so the ball leaves with topspin. In the original CAD the printed Launch Ramp is part of the robot: the POLLEN never reaches the hood lip or the ends of the ball-guide rails (${SH.lipDeg.toFixed(1)}°), so the hood angle (${SH.hoodCadDeg.toFixed(1)}° in the original CAD) does not change the launch. The <b>Hood angle</b> slider turns the hood plates, the rack gear and the rail ends in the drawing only.</p>
      ${(!cache.any) ? `<p><b>Check against the field:</b> the easiest passable POLLEN-centre point of the open CELL mouth (just inside the lip edge) is (y ${np[0].toFixed(1)}, z ${np[1].toFixed(1)} in). Even from the closest allowed robot position (${LIMITS.min.toFixed(1)} in) it needs ${need.toFixed(1)}° up; the Launch Ramp at ${p.launchAngle.toFixed(1)}° gives no RPM window.</p>` : ''}`;

    const dk = M.driveKin(p), mk = M.midtakeKin(p);
    $('doc').innerHTML = `
      <h4>HIVE: manual TU15</h4>
      <table>
        <tr><td>Frame base 49.46 in wide × 38.95 in deep; pivot axes 43.95 in above TILES</td><td>9.6.1</td></tr>
        <tr><td>2 CELLS per HIVE: gap ${MANUAL.gap} in, CELL depth ${MANUAL.cellDepth} in, span ${MANUAL.hiveSpan} in</td><td>Fig 9-9</td></tr>
        <tr><td>CELL mouth: ${MANUAL.openW} in wide × ${MANUAL.openH} in tall × 12 in deep; shoulder ${MANUAL.shoulder} in</td><td>9.6.2, Fig 9-11</td></tr>
        <tr><td>Mouth top ${MANUAL.openTop} in, mouth bottom ${MANUAL.openBottom} in, bottom of HIVE ${MANUAL.hiveBottom} in</td><td>Fig 9-10</td></tr>
        <tr><td>HIVE centre to centre 25.5 in (red HIVE at y = ${MANUAL.pivotY} in, audience side = low y)</td><td>Fig 9-10</td></tr>
        <tr><td>POLLEN ⌀ ${MANUAL.pollenDia} in; ${MANUAL.preload} pre-loaded per ROBOT; TIP 20 pts; POLLEN left in a CELL 2 pts</td><td>9.8, 10.3</td></tr>
      </table>
      <h4>HIVE pose worked out from those numbers</h4>
      <table>
        <tr><td>Pivot to mouth face = gap/2 + depth = 9.42 + 12.04</td><td>${g.rOuter.toFixed(2)} in</td></tr>
        <tr><td>Mouth face lean from vertical = asin((53.5 − 43.95) ÷ 21.46)</td><td>${g.alphaDeg.toFixed(2)}°</td></tr>
        <tr><td>Flat-edge corner → ridge corner, state 0 (audience-side CELL A up)</td><td>y ${g.flat[0].toFixed(2)}, z ${g.flat[1].toFixed(2)} → y ${g.peak[0].toFixed(2)}, z ${g.peak[1].toFixed(2)} in</td></tr>
        <tr><td>Flat-edge corner → ridge corner, state 1 (far-side CELL B up, after a TIP)</td><td>y ${op1.A[0].toFixed(2)}, z ${op1.A[1].toFixed(2)} → y ${op1.B[0].toFixed(2)}, z ${op1.B[1].toFixed(2)} in</td></tr>
        <tr><td>TIP: the HIVE rocks over the pivot (2 × ${g.alphaDeg.toFixed(2)}°) so the other CELL comes up at the other end of the beam, facing the far side (Fig 9-10: 30° rest tilt, 60° between the states, field CAD)</td><td>${(g.phiTip * R2D).toFixed(2)}°</td></tr>
        <tr><td>Ridge corner with CELL A up (manual top 65.6 in, 0.4 in inside nominal)</td><td>y ${g.peak[0].toFixed(2)}, z ${g.peak[1].toFixed(2)} in</td></tr>
        <tr><td>Usable POLLEN-centre height through the mouth at x = 0</td><td>${(MANUAL.pollenDia / 2).toFixed(2)} to ${g.hMax.toFixed(2)} in</td></tr>
        <tr><td>Gable roof slope (front view, half width 10 in, rise 6.39 in)</td><td>sin = ${S}</td></tr>
      </table>
      <h4>Our robot: Master Assembly (1).step (CAD)</h4>
      <table>
        <tr><td>Size: length × width × height</td><td>${CAD.length} × ${CAD.width} × ${CAD.height} in</td></tr>
        <tr><td>Wheel-base centre to front / back</td><td>${CAD.front} / ${CAD.back} in</td></tr>
        <tr><td>4 × 104 mm mecanum wheels; 16T motor pulley → 60T wheel pulley per wheel</td><td>wheel ⌀ ${CAD.wheelDia.toFixed(2)} in</td></tr>
        <tr><td>Shooter flywheel shaft at F ${fw[0].toFixed(2)} in, z ${fw[1].toFixed(2)} in: 72 mm printed drum (“Body2”) + 60 mm steel flywheel</td><td>⌀ ${SH.flywheelDia.toFixed(2)} · ${SH.steelDia.toFixed(2)} in</td></tr>
        <tr><td>“Launch Ramp (print)”: root-level STEP solid, lat −1.02 … 1.02 in, F 1.98 … 6.40 in, z 8.35 … 11.77 in, 46,091 mm³; groove ${SH.rampFromDeg.toFixed(0)}° … ${SH.rampToDeg.toFixed(0)}° at r ${SH.ballR.toFixed(3)} in, POLLEN squeezed ${SH.squeeze.toFixed(2)} in into the drum</td><td>drives the POLLEN</td></tr>
        <tr><td>Original hood ${SH.hoodCadDeg.toFixed(1)}° (lip ${SH.lipDeg.toFixed(1)}°): hood plates, rack gear, hood part and ball-guide rails; ball guides r ${SH.railR.toFixed(2)} in, scoop centre r ${SH.guideR.toFixed(3)} in → drum overlap ${SH.guideSqueeze.toFixed(2)} in (graze only); POLLEN on the ramp clears them by 0.16 in</td><td>hold the POLLEN</td></tr>
        <tr><td>POLLEN release point (ball centre) = Launch Ramp exit face at −15°</td><td>F ${SH.exit[0].toFixed(2)} in, z ${SH.exit[1].toFixed(2)} in</td></tr>
        <tr><td>Launch angle = tangent to the Launch Ramp arc at the exit face; the hood setting does not change it</td><td>${SH.exitAngle.toFixed(1)}° up</td></tr>
        <tr><td>Midtake: 4 “Simba's Wheel” stations (F, z, r): ${MT.rollerStations.map((q) => `(${q[0].toFixed(2)}, ${q[1].toFixed(2)}, ${q[2].toFixed(2)})`).join(', ')} in; motor F ${MT.motorPos[0]} in, z ${MT.motorPos[1]} in → 20T pulley (${MT.belt.motorPulley[0]}, ${MT.belt.motorPulley[1]}) → 155T 2M belt → 60T pulley on station 3 (3.07, 5.25)</td><td>path ${M.midtakePath().length.toFixed(1)} in</td></tr>
        <tr><td>POLLEN route (STEP): floor → belly plate “Part 19” (top z 0.80 in, front edge F 7.35 in) → “Ramp Plate” (5.10, 0.80) → (2.42, 1.80) → “Left/Right Ramp” chute (arcs r 8.903 about (6.403, 9.897) and r 3.268 about (1.988, 6.395)) → deck hole (r 2.20 in) → ball-guide hook → rails: in under the front of the robot, between the wheels</td><td>under the wheels</td></tr>
        <tr><td>Chassis: inner side plates (x ±4.25 … 4.38 in) F −6.06 … 7.95 in, z 0.80 … 7.51 in; outer side plates (x ±6.58 … 6.77 in) z 0.80 … 4.65 in with a rounded front; belly plate “Part 19” z 0.67 … 0.80 in; front wedges F 6.06 … 7.35 in; turret deck “Part 2” F −6.06 … 6.06 in, z 7.26 … 7.51 in with a r 2.20 in centre hole; 80T herringbone ring gear r 2.42 in, z 7.06 … 7.51 in; the shooter side plates (F −2.26 … 4.20 in, z 7.73 … 14.06 in) sit on the deck; 2 × GB 32 mm omni-wheel pods at F −2.75 in, z 0.62 in are the only parts that touch the floor (the mecanum wheels are 0.40 in up)</td><td>turret ring</td></tr>
        <tr><td>Motors in the STEP: 4 × 1620 rpm Yellow Jacket + 2 × bare 6000 rpm. Our robot: 4 × 435 rpm drive, 1 × 312 rpm midtake, 1 × 6000 rpm shooter</td><td>6 motors</td></tr>
        <tr><td>Wiring shown: FL ${D.PORTS.fl.label} · FR ${D.PORTS.fr.label} · BL ${D.PORTS.bl.label} · BR ${D.PORTS.br.label} · midtake ${D.PORTS.intake.label} · shooter ${D.PORTS.shooter.label}</td><td>Control / Expansion Hub</td></tr>
      </table>
      <h4>Fixed settings of the other motors (not adjustable: they do not change the shot)</h4>
      <table>
        <tr><td>Drive: 4 × 435 rpm × 16/60 → wheel ${dk.avgWheelRpm.toFixed(0)} rpm → ground speed (free speed)</td><td>${dk.speed.toFixed(1)} in/s</td></tr>
        <tr><td>Midtake: 312 rpm × 1:1 on the driven ${CAD.midtake.rollerDia.toFixed(2)} in Simba's Wheel roller (station 3) → surface ${mk.surface.toFixed(1)} in/s, POLLEN ${mk.ballSpeed.toFixed(1)} in/s with slip ${p.feedSlip}</td><td>1 every ${mk.interval.toFixed(2)} s</td></tr>
      </table>
      <p>The drive and midtake motors only move the robot and carry POLLEN to the flywheel. They do not change the flywheel speed or the flight, so the app keeps them at the robot's real values. The <b>Midtake feed</b> switch feeds one robot load: 4 POLLEN ride the midtake to the flywheel, then the feed stops and the switch clears.</p>
      <h4>Flight model</h4>
      <p><b>Launch.</b> Drum rim speed = 2π/60 · rpm · drum radius. POLLEN exit speed = grip × rim speed. Spin: the drum turns faster than the ball and drives it on the side toward the shaft, so the ball leaves with topspin, ω = (1 ÷ grip − 1) × exit speed ÷ ball radius = 0.67 × exit speed ÷ R (spin ratio −0.67).</p>
      <p><b>Flight.</b> RK4 integration (1 ms for the animation, 3 ms inside the solver) with gravity, quadratic drag ½ρ·Cd·A·v² and Magnus force ½ρ·Cl·A·v²; Cl = min(ClMax, max(−ClMax, ClK · r · ω ÷ v)) (negative Cl = topspin: the force pushes down).</p>
      <p><b>Scoring.</b> The whole POLLEN must fit through the pentagon mouth without touching it. While the mouth face cuts the ball, the ball's cross-section circle must stay inside the opening (flat lip at h = 0, gable roof at h = 14 with slope sin = ${S}). Clearance is the smallest remaining distance to the lip edge or the gable roof during that test (3-D distance). A clean pass scores: the ball then bounces inside the CELL and drops into the pocket. A rim hit clanks off the edge of the mouth (bottom edge or top edge) and bounces away. Short shots pass under the CELL or clip its underside; a ball that gets in and clips the roof or floor of the CELL from inside is turned back out. Long shots sail over the CELL. Misses also rebound off the CELLS and the pivot hub. Low shots land in front of the HIVE and high shots land behind it, up to the audience wall or the far edge of the view. A ball that comes down over the ridge of a mouth that faces away (state 1) is judged on the same cut circle for the whole cut, with the true distance to the lip and ridge edges, and its centre must cross the mouth face between A and B.</p>
      <p><b>Distance.</b> The robot stays square in front of the HIVE: the launch point is level with the CELL centre (the mouth is 20 in wide), so sideways aim error is not simulated. The robot can move from ${LIMITS.min.toFixed(1)} in (back of the robot at the wall) to ${LIMITS.max.toFixed(1)} in (front of the robot at the HIVE frame base).</p>
      <p><b>Inside the CELL.</b> The ball is treated in the side-view plane (x = 0). The HIVE tips at 8 POLLEN in the open CELL: this is a simulator setting, the manual gives no number. A TIP scores 20 points and empties the CELL. A TIP is a slow rock of ${(g.phiTip * R2D).toFixed(1)}° about the pivot (animated over 2 s; the real HIVE is slow, the manual gives no time): the full CELL goes down on its side and its POLLEN spills out to the floor, and the other CELL comes up at the other end of the pivot with its mouth facing the far side. So after a TIP the open CELL is on the far side and its mouth faces away from the audience: a POLLEN from the audience side comes down along the face (${M.farSideDropDeg[0]}–${M.farSideDropDeg[1]}° below horizontal at the mouth) and clips the ridge edge, while a clean drop needs ${M.farSideNeedDeg().toFixed(1)}° or more. The solver therefore finds no RPM window in state 1: TIP the HIVE back (Reset HIVE) or shoot from the far side.</p>
      <h4>Estimates (fixed for this app)</h4>
      <p>POLLEN mass 0.025 kg (AndyMark: about 25 g), Cd 0.50, ClK 1.0, ClMax 0.33, grip 0.60, spin ratio −0.67 (topspin) and midtake slip 0.75 are estimates, not manual or CAD values (the mass is the AndyMark value; the first version used 0.070 kg). Measure your robot and shoot on a real field to tune them.</p>
      <div class="rst"><span>Put the starting values back: robot at ${DEFAULTS.robotY} in from the wall, flywheel at the solved RPM (or ${fmt0(DEFAULTS.shooter)} rpm if no RPM scores), HIVE and score reset.</span><button class="gh" id="resetAll">Reset all</button></div>`;
    $('resetAll').onclick = resetAll;
  }
  // Clear the HIVE run (hive, cells, tip, animation, POLLEN, feed). load = true also refills the 4 manual POLLEN.
  function resetSim(load) {
    sim.hive = M.newHive(); sim.phi = 0; sim.tip = null; sim.flash = null; sim.spill = []; sim.balls = []; sim.feed = false; sim.feedLeft = 0; sim.nextFeed = 0; sim.lastLaunch = -9;
    if (load) sim.preload = MANUAL.preload;
    $('feed').checked = false;
  }
  function resetAll() {
    for (const k of Object.keys(DEFAULTS)) p[k] = DEFAULTS[k];
    p.robotY = clamp(p.robotY, LIMITS.min, LIMITS.max); p.shooter = clamp(p.shooter, 0, 6000);
    resetSim(true);
    const s0 = M.solveWindow(p, 0);
    if (s0.sweet) p.shooter = Math.round(s0.sweet.mid);
    recompute(); syncOutputs(); drawChart(); drawDetail(); updateTable(); save();
  }

  // ============================ readouts ============================
  function syncOutputs() {
    const sw = cache.solve, shot = cache.shot;
    const ns = $('n_shooter'), ss = $('s_shooter');
    if (document.activeElement !== ns) ns.value = fmtN(p.shooter);
    if (+ss.value !== p.shooter) ss.value = p.shooter;
    const nd = $('n_dist'), sd = $('s_dist');
    if (document.activeElement !== nd) nd.value = +p.robotY.toFixed(2);
    if (+sd.value !== p.robotY) sd.value = p.robotY;
    const nh = $('n_hood'), shd = $('s_hood');
    if (document.activeElement !== nh) nh.value = p.hoodAngle.toFixed(1);
    if (+shd.value !== p.hoodAngle) shd.value = p.hoodAngle;

    // robot distance
    const front = p.robotY + CAD.front, gap = MANUAL.frameBaseY0 - front;
    $('distSum').innerHTML = `Robot front <b>${front.toFixed(1)} in</b> from the audience wall · <b>${gap.toFixed(1)} in</b> short of the HIVE frame base. The robot stays square in front of the HIVE: no sideways aim, only the distance to the wall moves it. Drag the robot on the scene or use the slider.`;
    // shooter
    const li = M.launchInfo(p, p.shooter);
    $('shooterSum').innerHTML = `Drum rim <b>${(li.vfw / INCH_M).toFixed(0)} in/s</b> → POLLEN exit <b>${(li.v0 / INCH_M).toFixed(0)} in/s</b> at ${p.launchAngle.toFixed(1)}° up (Launch Ramp) · topspin <b>${Math.abs(li.spin).toFixed(0)} rad/s</b>.`;
    // hood angle (drawing) and Launch Ramp release
    $('hoodSum').innerHTML = `Hood at <b>${p.hoodAngle.toFixed(1)}°</b> on the rack (original CAD ${SH.hoodCadDeg.toFixed(1)}°: hood lip and rail ends at ${SH.lipDeg.toFixed(1)}° about the shaft). The Launch Ramp sets the launch: POLLEN release point F <b>${p.launchForward.toFixed(2)} in</b>, z <b>${p.launchHeight.toFixed(2)} in</b>, launch at <b>${p.launchAngle.toFixed(1)}° up</b>, for every hood setting. On the ramp the POLLEN clears the guides by 0.16 in and the hood plates by 0.25 in.`;

    // solver card
    $('solvKick').textContent = 'Solver · flywheel RPM needed · open CELL: ' + (sim.hive.state === 0 ? 'audience side (A)' : 'far side (B)');
    if (sw.sweet) {
      $('solvRpm').textContent = fmt0(sw.sweet.mid);
      const open = sw.sweet.hi >= sw.rpmMax - 0.5;
      $('solvRange').innerHTML = `Scores from <b>${fmt0(sw.sweet.lo)}</b> to <b>${fmt0(sw.sweet.hi)}</b> rpm${open ? ' (still scores at 6,000)' : ''} · window <b>${fmt0(sw.sweet.hi - sw.sweet.lo)}</b> rpm wide${sw.windows.length > 1 ? ' · ' + sw.windows.length + ' separate windows' : ''}.`;
      $('solvExit').innerHTML = `POLLEN exit speed <b>${sw.exit.min.toFixed(0)}–${sw.exit.max.toFixed(0)} in/s</b> (sweet spot ${sw.exit.mid.toFixed(0)} in/s) · best clearance <b>${sw.sweet.margin.toFixed(1)} in</b> inside the mouth.`;
    } else {
      $('solvRpm').textContent = '—';
      if (sim.hive.state === 1) {
        $('solvRange').innerHTML = 'No flywheel RPM from 0 to 6,000 scores: the open far-side CELL (B) faces the far side of the field.';
        $('solvExit').innerHTML = `From the audience side the POLLEN reaches the far-side mouth falling at <b>${M.farSideDropDeg[0]}–${M.farSideDropDeg[1]}°</b> below horizontal, and the far-side opening leans ${M.hiveGeometry().alphaDeg.toFixed(0)}° away from it: a clean drop needs <b>${M.farSideNeedDeg().toFixed(1)}°</b> or more. Every shot clips the ridge edge or falls short. TIP the HIVE back (Reset HIVE) or shoot from the far side.`;
      } else {
        $('solvRange').innerHTML = 'No flywheel RPM from 0 to 6,000 scores from this distance.';
        $('solvExit').innerHTML = cache.any
          ? `POLLEN exit speed at 6,000 rpm is <b>${sw.maxExit.toFixed(0)} in/s</b>. From here the launch angle (${p.launchAngle.toFixed(1)}°, Launch Ramp) cannot reach the mouth: move the robot closer to the wall.`
          : `The Launch Ramp releases the POLLEN at <b>${p.launchAngle.toFixed(1)}°</b> from F ${p.launchForward.toFixed(2)} in, z ${p.launchHeight.toFixed(1)} in (robot centre). The easiest passable point of the CELL mouth (just inside the lip edge) needs at least <b>${needDeg().toFixed(1)}°</b> from the closest allowed robot position (${LIMITS.min.toFixed(1)} in). No RPM from any distance reaches the CELL with this launch angle.`;
      }
    }
    $('chartR').textContent = sw.windows.length ? 'green = scores' : 'no RPM scores: all below 0';
    $('useRpm').disabled = !sw.sweet;
    const stEl = $('status');
    let msg, cls;
    if (shot.zone === 'score') {
      msg = `Current ${fmt0(p.shooter)} rpm scores · ${shot.margin.toFixed(1)} in clearance in the mouth.`; cls = 'good';
    } else if (!sw.sweet) {
      if (sim.hive.state === 1) {
        msg = `Current ${fmt0(p.shooter)} rpm: ${missText(shot)}. The open far-side CELL (B) faces away from the audience: no RPM scores from this side. Press Reset HIVE to bring CELL A up again, or shoot from the far side.`;
      } else msg = cache.any
        ? `Current ${fmt0(p.shooter)} rpm: ${missText(shot)}. No RPM in range scores from here: move the robot closer to the wall.`
        : `Current ${fmt0(p.shooter)} rpm: ${missText(shot)}. The Launch Ramp sends the POLLEN out at ${p.launchAngle.toFixed(1)}° up, the CELL needs ${needDeg().toFixed(1)}° or more from the closest allowed robot position: no RPM scores from any distance at this launch angle.`;
      cls = 'bad';
    } else {
      let w = sw.windows[0], best = Infinity;
      for (const c of sw.windows) { const d = p.shooter < c.lo ? c.lo - p.shooter : p.shooter > c.hi ? p.shooter - c.hi : 0; if (d < best) { best = d; w = c; } }
      if (p.shooter < w.lo) msg = `Current ${fmt0(p.shooter)} rpm is too low (${missText(shot)}). Raise the flywheel by ${Math.ceil(w.lo - p.shooter)} rpm: it scores from ${fmt0(w.lo)} rpm.`;
      else if (p.shooter > w.hi) msg = `Current ${fmt0(p.shooter)} rpm is too high (${missText(shot)}). Lower the flywheel by ${Math.ceil(p.shooter - w.hi)} rpm: it scores up to ${fmt0(w.hi)} rpm.`;
      else msg = `Current ${fmt0(p.shooter)} rpm: ${missText(shot)}.`;
      cls = 'warn';
    }
    stEl.textContent = msg; stEl.className = cls;

    // shot strip
    const res = $('resTxt');
    res.textContent = zoneShort(shot); res.className = shot.zone === 'score' ? 'good' : 'bad';
    $('stV').textContent = (li.v0 / INCH_M).toFixed(0) + ' in/s';
    $('stA').textContent = shot.apex != null ? shot.apex.toFixed(1) + ' in' : '—';
    // where the ball centre crosses the mouth face: s along the opening from the lip edge (0 .. 14 in = the mouth)
    const cs = shot.cross ? shot.cross.s : null;
    $('stE').textContent = cs == null ? '—'
      : cs < 0 ? (-cs).toFixed(1) + ' in below lip'
      : cs > MANUAL.openH ? (cs - MANUAL.openH).toFixed(1) + ' in above ridge'
      : cs.toFixed(1) + ' in up the face';
    // clearance: free distance to lip / gable roof for a score; gap to the rim edge for a rim hit only
    const cl = $('stC'), cg = shot.zone === 'score' ? shot.margin : (shot.zone === 'lowRim' || shot.zone === 'highRim') ? shot.gap : null;
    cl.textContent = shot.cross && cg != null ? sgn(cg) + ' in' : '—';
    cl.className = !shot.cross || cg == null ? '' : shot.zone === 'score' ? 'good' : cg < 0 ? 'bad' : '';

    // actions
    $('fire').textContent = 'Fire POLLEN · ' + sim.preload + ' left';
    $('fire').disabled = sim.preload <= 0 || !!sim.tip;
    $('reload').disabled = sim.preload >= MANUAL.preload;
    $('feed').checked = sim.feed;
    markTable();
    syncScore();
  }
  function syncScore() {
    const h = sim.hive;
    $('score').innerHTML = `POLLEN in open CELL <b>${h.contents.length}</b> (${h.contents.length * MANUAL.pointsCell} pts) · HIVE tips <b>${h.tips}</b> (${h.tips * MANUAL.pointsTip} pts) · HIVE points <b>${M.hivePoints(h)}</b>`;
  }
  function onParam() { recompute(); syncOutputs(); drawChart(); refreshTable(); save(); }

  // ============================ chart ============================
  function drawChart() {
    const cv = $('chart'), w = cv.clientWidth, h = 148;
    if (!w) return;
    const dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const sw = cache.solve; if (!sw) return;
    const L = 30, Rr = 8, T = 10, B = 16;
    // with no scoring window every crossing is far below zero: stretch the axis down so the curve stays visible
    let yMin = -4.2, yMax = 6.2, ticks = [6, 0, -4];
    if (!sw.windows.length) {
      let lo = 0; for (const q of sw.curve) if (q.crossed) lo = Math.min(lo, q.margin);
      if (lo < -6) { yMin = Math.floor((lo - 3) / 10) * 10; yMax = 1.5; ticks = [0, Math.round(yMin / 20) * 10, yMin]; }
    }
    const px = (rpm) => L + (rpm / sw.rpmMax) * (w - L - Rr);
    const py = (m) => T + ((yMax - clamp(m, yMin, yMax)) / (yMax - yMin)) * (h - T - B);
    g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(L, T, w - L - Rr, h - T - B);
    lineSeg(g, L, py(0), w - Rr, py(0), 'rgba(255,255,255,.22)', 1, [3, 3]);
    for (const win of sw.windows) {
      const a = px(win.lo), b = px(win.hi);
      g.fillStyle = 'rgba(74,222,128,.17)'; g.fillRect(a, T, Math.max(1.5, b - a), h - T - B);
      lineSeg(g, a, T, a, h - B, 'rgba(74,222,128,.5)', 1); lineSeg(g, b, T, b, h - B, 'rgba(74,222,128,.5)', 1);
    }
    const pts = sw.curve;
    // only RPM that reach the mouth face have a clearance value (a ball that drops short has none)
    g.beginPath(); let pen = false;
    pts.forEach((q) => { if (!q.crossed) { pen = false; return; } const x = px(q.rpm), y = py(q.margin); if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; } });
    g.strokeStyle = 'rgba(148,197,255,.7)'; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke();
    g.strokeStyle = '#4ade80'; g.lineWidth = 2.4; g.beginPath();
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (a.margin >= 0 && b.margin >= 0) { g.moveTo(px(a.rpm), py(a.margin)); g.lineTo(px(b.rpm), py(b.margin)); }
    }
    g.stroke();
    if (sw.sweet) { const x = px(sw.sweet.mid); lineSeg(g, x, T, x, h - B, 'rgba(74,222,128,.6)', 1, [3, 3]); circ(g, x, py(sw.sweet.margin), 3.5, '#4ade80'); }
    const xc = px(clamp(p.shooter, 0, sw.rpmMax));
    lineSeg(g, xc, T, xc, h - B, 'rgba(253,224,71,.85)', 1.6);
    if (cache.shot.crossed) circ(g, xc, py(cache.shot.margin), 4, '#fde047', '#0b0e14', 1.5);
    else circ(g, xc, h - B - 4, 4, '#fb7185', '#0b0e14', 1.5);   // ball does not reach the mouth face
    label(g, fmt0(p.shooter) + ' rpm', clamp(xc, 38, w - 38), T + 5, '#fde047', 10, 'center', 700, MONO);
    g.font = `600 10px ${MONO}`; g.fillStyle = 'rgba(255,255,255,.42)'; g.textBaseline = 'middle';
    g.textAlign = 'right'; for (const tv of ticks) g.fillText(tv > 0 ? '+' + tv : String(tv), L - 5, py(tv));
    g.textAlign = 'center'; for (const r of [0, 1500, 3000, 4500, 6000]) g.fillText(fmt0(r), clamp(px(r), 16, w - 22), h - 7);
  }

  // ============================ robot drawing: our CAD cut in half ============================
  // BIO_CAD2D (src/cad2d.js) is the ORIGINAL robot CAD (Master Assembly (1).before-hood-fix.step) cut at the mid-plane x = 0, near half removed, seen from
  // the right side: visible CAD edges and silhouettes per layer, plus the closed section loops where the plane cuts
  // solid material (drawn as hatched cut faces). Points are inches in the robot frame: F forward, z up.
  // Layers struct, drive, midtake, shooter are fixed; layer hood (hood plates, rack gear, rail ends) turns about the
  // flywheel shaft with the Hood angle slider (the original CAD hood rests at 43.3 deg).
  const CAD2 = (typeof BIO_CAD2D !== 'undefined') ? BIO_CAD2D : null;
  const CAD_RGB = { struct: [103, 232, 249], drive: [251, 191, 36], midtake: [163, 230, 53], shooter: [244, 114, 182], hood: [249, 168, 212] };
  const CAD_BOX = { f0: -6.35, f1: 8.3, z0: -0.35, z1: 14.45 };     // robot drawing box (in): CAD + small margin
  const CAD_FIXED = ['struct', 'drive', 'midtake', 'shooter'];
  const cadCache = new Map();
  const hatchTiles = {};
  const cRGB = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  function cadHatchPattern(g, col, big) {
    const key = col.join(',') + (big ? 'b' : 's');
    let tile = hatchTiles[key];
    if (!tile) {
      const n = big ? 9 : 7;
      tile = document.createElement('canvas'); tile.width = n; tile.height = n;
      const tg = tile.getContext('2d');
      tg.strokeStyle = cRGB(col, 0.4); tg.lineWidth = big ? 1.1 : 0.9;
      tg.beginPath(); tg.moveTo(-1, n + 1); tg.lineTo(n + 1, -1); tg.moveTo(n - 1, n + 1); tg.lineTo(n + 1, n - 1); tg.stroke();
      hatchTiles[key] = tile;
    }
    return g.createPattern(tile, 'repeat');
  }

  // flat point list [F, z, F, z, ...] -> subpath; map(F, z) -> [px, py]
  function cadSub(g, flat, map) {
    const p0 = map(flat[0], flat[1]); g.moveTo(p0[0], p0[1]);
    for (let i = 2; i < flat.length; i += 2) { const p = map(flat[i], flat[i + 1]); g.lineTo(p[0], p[1]); }
  }

  // offscreen render of the fixed CAD layers + hatched cut faces for a world box, cached by scale
  function cadStatic(s, q, box, big) {
    const id = (big ? 'b' : 's') + '|' + s.toFixed(4) + '|' + box.f0 + ',' + box.f1 + ',' + box.z0 + ',' + box.z1 + '|' + q;
    let c = cadCache.get(id);
    if (c) return c;
    const Wc = (box.f1 - box.f0) * s, Hc = (box.z1 - box.z0) * s;
    const cv2 = document.createElement('canvas');
    cv2.width = Math.max(1, Math.round(Wc * q)); cv2.height = Math.max(1, Math.round(Hc * q));
    const g = cv2.getContext('2d');
    g.setTransform(q, 0, 0, q, 0, 0);
    const map = (F, z) => [(F - box.f0) * s, (box.z1 - z) * s];
    g.lineJoin = 'round'; g.lineCap = 'round';
    // 1. cut faces at the plane x = 0: solid material the cut goes through (hatched + bright outline)
    for (const lay of CAD_FIXED) {
      const cut = CAD2.cut && CAD2.cut[lay]; if (!cut) continue;
      const col = CAD_RGB[lay];
      if (cut.closed && cut.closed.length) {
        const path = new Path2D();
        for (const flat of cut.closed) {
          const p0 = map(flat[0], flat[1]); path.moveTo(p0[0], p0[1]);
          for (let i = 2; i < flat.length; i += 2) { const p = map(flat[i], flat[i + 1]); path.lineTo(p[0], p[1]); }
          path.closePath();
        }
        g.fillStyle = cRGB(col, big ? 0.09 : 0.11); g.fill(path, 'evenodd');
        g.fillStyle = cadHatchPattern(g, col, big); g.fill(path, 'evenodd');
        g.strokeStyle = cRGB(col, 0.95); g.lineWidth = big ? 1.7 : 1.0; g.stroke(path);
      }
      if (cut.open && cut.open.length) {
        g.beginPath(); for (const flat of cut.open) cadSub(g, flat, map);
        g.strokeStyle = cRGB(col, 0.95); g.lineWidth = big ? 1.7 : 1.0; g.stroke();
      }
    }
    // 2. visible edges and silhouettes of the far (left) half behind the cut plane
    for (const lay of CAD_FIXED) {
      const L = CAD2.layers[lay], col = CAD_RGB[lay];
      if (L.outl.length) { g.beginPath(); for (const flat of L.outl) cadSub(g, flat, map); g.strokeStyle = cRGB(col, big ? 0.55 : 0.44); g.lineWidth = big ? 1.5 : 0.95; g.stroke(); }
      g.beginPath(); for (const flat of L.vis) cadSub(g, flat, map);
      g.strokeStyle = cRGB(col, big ? 0.9 : 0.72); g.lineWidth = big ? 1.25 : 0.8; g.stroke();
    }
    c = { cv: cv2, w: Wc, h: Hc };
    if (cadCache.size > 6) cadCache.delete(cadCache.keys().next().value);
    cadCache.set(id, c);
    return c;
  }

  // the movable hood layer (hood plates, rack gear, ball-guide rail ends): original CAD position turned about the shaft
  // by (hood angle - original CAD hood angle). The Launch Ramp is in the fixed shooter layer. style = { outA, outW, visA, visW, glow }
  function cadHood(g, tx, ty, s, style) {
    const L = CAD2.layers.hood;
    const th = (p.hoodAngle - SH.hoodCadDeg) * D2R, ct = Math.cos(th), st = Math.sin(th);
    const F0 = SH.flywheelPos[0], Z0 = SH.flywheelPos[1];
    const map = (F, z) => { const dF = F - F0, dz = z - Z0; return [tx + (F0 + dF * ct - dz * st) * s, ty - (Z0 + dF * st + dz * ct) * s]; };
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    if (style.glow) { g.shadowColor = cRGB(CAD_RGB.hood, 0.85); g.shadowBlur = style.glow; }
    if (L.outl.length) { g.beginPath(); for (const flat of L.outl) cadSub(g, flat, map); g.strokeStyle = cRGB(CAD_RGB.hood, style.outA); g.lineWidth = style.outW; g.stroke(); }
    g.beginPath(); for (const flat of L.vis) cadSub(g, flat, map);
    g.strokeStyle = cRGB(CAD_RGB.hood, style.visA); g.lineWidth = style.visW; g.stroke();
    g.restore();
  }

  function drawRobot(g, tx, ty, s, detail) {
    const q = Math.min(2, devicePixelRatio || 1);
    const img = cadStatic(s, q, CAD_BOX, false);
    g.drawImage(img.cv, tx + CAD_BOX.f0 * s, ty - CAD_BOX.z1 * s, img.w, img.h);
    cadHood(g, tx, ty, s, { outA: 0.58, outW: 1.2, visA: 0.95, visW: 1.55 });
    const fx = (F) => tx + F * s, fz = (z) => ty - z * s, lw = (v) => Math.max(1, v * s), T = sim.t;
    const fw = SH.flywheelPos, fwR = p.flywheelDia / 2, MT = CAD.midtake, aArc = SH.ballR;
    const lipDeg = SH.rampToDeg;                       // Launch Ramp exit face
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    // POLLEN path (ball-centre route from the CAD faces): up the hook to the launcher entry ...
    {
      const path = M.midtakePath(); g.beginPath();
      path.pts.forEach((q2, i) => { const x = fx(q2[0]), y = fz(q2[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.strokeStyle = 'rgba(253,224,71,.4)'; g.lineWidth = lw(0.04); g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
      // ... and round the Launch Ramp groove to its exit face: the POLLEN-centre circle about the shaft
      g.beginPath();
      for (let i = 0; i <= 14; i++) { const ph = (SH.rampFromDeg + (lipDeg - SH.rampFromDeg) * i / 14) * D2R; const x = fx(fw[0] + aArc * Math.cos(ph)), y = fz(fw[1] + aArc * Math.sin(ph)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.strokeStyle = 'rgba(253,224,71,.5)'; g.lineWidth = lw(0.04); g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
    }
    // flywheel / drum: spin marks over the CAD drum section
    {
      const cx = fx(fw[0]), cy = fz(fw[1]), fAng = -(2 * Math.PI / 60) * p.shooter * 0.1 * T;
      g.beginPath();
      for (let k = 0; k < 5; k++) { const a = fAng + k * 6.2832 / 5; g.moveTo(cx + Math.cos(a) * 0.34 * s, cy - Math.sin(a) * 0.34 * s); g.lineTo(cx + Math.cos(a) * fwR * 0.8 * s, cy - Math.sin(a) * fwR * 0.8 * s); }
      g.strokeStyle = 'rgba(244,114,182,.8)'; g.lineWidth = lw(0.05); g.stroke();
      circ(g, cx, cy, 0.3 * s, 'rgba(7,11,18,.9)', 'rgba(244,114,182,.95)', lw(0.045));
    }
    // launch arrow from the release point (Launch Ramp exit face)
    {
      const th = p.launchAngle * D2R, ex = p.launchForward, ez = p.launchHeight, al = detail ? 2.6 : 2.4;
      const hx = Math.cos(th), hz = Math.sin(th), px2 = -hz, pz2 = hx, ax = ex + hx * al, az = ez + hz * al;
      lineSeg(g, fx(ex), fz(ez), fx(ax), fz(az), 'rgba(253,224,71,.95)', lw(0.075));
      g.beginPath();
      g.moveTo(fx(ax), fz(az));
      g.lineTo(fx(ax - hx * 0.6 + px2 * 0.3), fz(az - hz * 0.6 + pz2 * 0.3));
      g.lineTo(fx(ax - hx * 0.6 - px2 * 0.3), fz(az - hz * 0.6 - pz2 * 0.3));
      g.closePath(); g.fillStyle = 'rgba(253,224,71,.95)'; g.fill();
      circ(g, fx(ex), fz(ez), 0.16 * s, '#fde047');
    }
    g.restore();
  }

  // ============================ up close: whole robot CAD cut + real physics ============================
  // The big view shows the robot CAD cut in half (the whole robot: intake tunnel, belly plate, Ramp Plate, chute with
  // the Simba's Wheel rollers, midtake motor, belt and pulleys, turret deck, ball-guide hook, Launch Ramp, shooter motor,
  // drum and hood) plus the floor in front. A POLLEN rolls in on the floor, rides up the ramp and the chute under the
  // rollers, round the hook to the flywheel, is pinched under the 72 mm drum (0.254 in squeeze) and driven round the
  // Launch Ramp groove at constant acceleration from the midtake speed to the flight-model exit speed (grip x drum rim
  // speed); at the ramp exit face (-15 deg) it leaves along the tangent (75 deg) with topspin and flies with gravity, drag and Magnus force (RK4, 1 ms). If the drum rim
  // is slower than the arriving ball, the POLLEN jams under the drum and only goes on when the RPM is high enough.
  // Time scale: Auto slow-mo (fast on the intake, very slow under the drum and just after) or the Speed slider.
  const MT = CAD.midtake;
  const cu = {
    open: false, cv: null, ctx: null, W: 0, H: 0, dpr: 1,
    region: { f0: -7.6, f1: 11.4, z0: -0.55, z1: 15.35 },  // min window (in): whole robot + floor in front + flight
    view: { s: 1, ox: 0, oy: 0 }, box: null,                // px per inch, screen origin of (F = 0, z = 0), shown box
    auto: true, speed: 0.12, warp: 0.12,                    // auto slow-mo on/off, manual time scale, shown time scale
    t: 0, hudT: -1, nextSpawn: 0.3, balls: [], fx: [],
    drumAng: 0, rollAng: [0.3, 0, 0, 0], pulAng: 0.2, motAng: 0, shMotAng: 0.4, beltOff: 0, lastRun: null,
    tail: 0.9,                                              // last inches of the midtake path in the slow-mo zone
    autoFast: 0.18, autoSlow: 0.011,
  };
  const CU_WMIN = 0.0036, CU_WMAX = 1;                      // time-scale limits of the Speed slider (real time .. very slow)
  const cuWarpFromT = (v) => CU_WMAX * Math.pow(CU_WMIN / CU_WMAX, v / 100);
  const cuTFromWarp = (w) => clamp(Math.log(w / CU_WMAX) / Math.log(CU_WMIN / CU_WMAX) * 100, 0, 100);
  const cuWarpTxt = (w) => '× ' + (w < 0.01 ? w.toFixed(4) : w < 0.1 ? w.toFixed(3) : w.toFixed(2));
  function cuSyncSpeed() {
    const w = cu.warp, tx = cuWarpTxt(w);
    $('cuWarp').textContent = tx; $('cuSpeedTxt').textContent = tx;
    if (cu.auto) { const sl = $('cuSpeed'); if (sl) sl.value = String(Math.round(cuTFromWarp(w))); }
  }
  // where a POLLEN is on the midtake path (for the live readout); the chute arcs come from the CAD data
  function cuWhere(s) {
    const q = M.pathAt(s), R = rb(), c0 = MT.chute[0], c1 = MT.chute[1];
    if (q[0] > MT.belly.F0 + 1.25) return 'floor';
    if (Math.abs(Math.hypot(q[0] - c0.F, q[1] - c0.z) - (c0.r - R)) < 0.06 || Math.abs(Math.hypot(q[0] - c1.F, q[1] - c1.z) - (c1.r - R)) < 0.06) return 'chute';
    if (q[1] > 6.3) return 'hook';
    if (q[1] < MT.belly.z + R + 0.06) return 'belly plate';
    return 'ramp plate';
  }

  function cuAccel(b, vF, vz, out) {
    // gravity, quadratic drag and Magnus force (same coefficients and signs as the flight model; b.spin = topspin, rad/s)
    const rM = rb() * INCH_M, vM = Math.hypot(vF, vz) * INCH_M;
    if (vM < 1e-6) { out[0] = 0; out[1] = -p.gravity / INCH_M; return; }
    const q = 0.5 * p.rho * Math.PI * rM * rM / p.ballMass;
    const cl = clamp(p.ClK * rM * (-b.spin) / vM, -p.ClMax, p.ClMax);
    const vx = vF * INCH_M, vy = vz * INCH_M;
    const fd = q * p.Cd * vM, fm = q * cl * vM;
    out[0] = (-fd * vx - fm * vy) / INCH_M;
    out[1] = (-fd * vy + fm * vx - p.gravity) / INCH_M;
  }

  function cuStep(dt) {
    if (!cu.open) return;
    dt = Math.min(0.05, Math.max(0, dt));
    const path = M.midtakePath(), L = path.length, R = rb();
    const run = M.launcherRun(p), mk = M.midtakeKin(p);
    const fw = SH.flywheelPos, rc = SH.ballR, s = cu.view.s, fxS = (F) => cu.view.ox + F * s, fzS = (z) => cu.view.oy - z * s;
    cu.lastRun = run;
    // time scale: auto slow-mo (fast on the intake, very slow under the drum and just after) or the Speed slider
    const lead = cu.balls.find((b) => b.phase === 'rails') || cu.balls.find((b) => b.phase === 'flight' && b.age < 0.035)
      || cu.balls.find((b) => b.phase === 'path' && b.s > L - cu.tail);
    const target = cu.auto ? (lead ? cu.autoSlow : cu.autoFast) : cu.speed;
    cu.warp += (target - cu.warp) * (1 - Math.exp(-dt * (cu.auto ? 8 : 14)));
    const dtp = dt * cu.warp;
    cu.t += dt;
    cu.drumAng += run.w * dtp;
    // turning parts (shown angle = real angular speed x time scale): 4 rollers, 60T + 20T pulleys, motor rotors, belt
    for (let i = 0; i < MT.rollerStations.length; i++) cu.rollAng[i] -= (mk.surface / MT.rollerStations[i][2]) * dtp;
    cu.pulAng -= (mk.rollerRpm * Math.PI / 30) * dtp;
    cu.motAng -= (mk.rollerRpm * Math.PI / 30) * dtp;
    cu.beltOff += mk.surface * dtp;
    cu.shMotAng += run.w * dtp;
    // feed a new ball when the launcher is free: it starts on the floor in front of the robot
    if (!cu.balls.some((b) => b.phase === 'path' || b.phase === 'rails') && cu.t >= cu.nextSpawn) {
      cu.balls.push({ phase: 'path', s: 0, rot: 0, age: 0, trail: [], v: mk.ballSpeed, jam: false });
      cu.nextSpawn = cu.t + 0.45;
    }
    for (const b of cu.balls) {
      b.age += dtp;
      if (b.phase === 'path') {
        if (mk.ballSpeed > 0.2) b.s += mk.ballSpeed * dtp;
        b.v = mk.ballSpeed; b.rot += (mk.ballSpeed / R) * dtp;       // rolling: on the floor and up the chute (counter-clockwise)
        b.trail.push(M.pathAt(Math.max(0, b.s - 0.03))); if (b.trail.length > 22) b.trail.shift();
        if (b.s >= L - 1e-6) { b.phase = 'rails'; b.phi = run.phi0; b.v = mk.ballSpeed; b.vStart = mk.ballSpeed; b.phiStart = run.phi0; b.age = 0; b.trail = []; b.puff = 0; b.jam = !run.grips; }
      } else if (b.phase === 'rails') {
        // r = ballR circle about the shaft (Launch Ramp groove): the spinning drum grips the ball (squeeze 0.254 in) and drives it round.
        // Constant acceleration (M.launcherRun): the speed follows from the angle exactly (v^2 = vStart^2 + 2 a rc dPhi)
        // and the angle is integrated in small substeps, so the launch speed is right at every time scale.
        if (run.grips) {
          if (b.jam) { b.jam = false; b.vStart = Math.max(0, b.v); b.phiStart = b.phi; }
          const n = Math.max(1, Math.min(200, Math.ceil(dtp / 0.0005))), hs = dtp / n;
          for (let k = 0; k < n; k++) {
            const vL = Math.sqrt(Math.max(0, b.vStart * b.vStart + 2 * run.a * rc * (b.phi - b.phiStart)));
            b.phi += (vL / rc) * hs;
            b.rot -= (Math.abs(p.spin) * vL / R) * hs;               // drum drives on the inner side: topspin (clockwise)
            if (b.phi >= run.phi1) { b.phi = run.phi1; break; }
          }
          b.v = Math.sqrt(Math.max(0, b.vStart * b.vStart + 2 * run.a * rc * (b.phi - b.phiStart)));
          b.trail.push([fw[0] + rc * Math.cos(b.phi), fw[1] + rc * Math.sin(b.phi)]); if (b.trail.length > 22) b.trail.shift();
        } else {
          // drum rim slower than the arriving ball (or stopped): the POLLEN is caught at the nip, squeezed and jams
          b.jam = true;
          b.v *= Math.exp(-dtp * 300);
          b.phi = Math.min(run.phi1 - 0.02, b.phi + (b.v / rc) * dtp);
          b.rot -= (run.vRim / R) * dtp;
          b.trail.length = 0;
        }
        // fuzz and sparks at the drum nip while the ball is squeezed in
        if (b.phi - run.phi0 < 0.5 && cu.fx.length < 60) {
          const x0 = fxS(fw[0] + SH.drumR * Math.cos(b.phi)), y0 = fzS(fw[1] + SH.drumR * Math.sin(b.phi));
          for (let k = 0; k < 2; k++) cu.fx.push({ x: x0, y: y0, vx: (Math.random() - 0.15) * 90, vy: (Math.random() - 0.75) * 90, life: 0.28 + Math.random() * 0.3, max: 0.55, r: 1.2 + Math.random() * 1.8 });
        }
        if (b.phi >= run.phi1) {
          const c1 = Math.cos(run.phi1), s1 = Math.sin(run.phi1);
          b.phase = 'flight'; b.age = 0;
          b.F = fw[0] + rc * c1; b.z = fw[1] + rc * s1;
          b.vF = b.v * (-s1); b.vz = b.v * c1;           // tangent to the rail circle at the lip: up and forward
          b.spin = Math.abs(p.spin) * b.v / R;           // topspin after the Launch Ramp, rad/s
          b.v0 = b.v;
        }
      } else if (b.phase === 'flight') {
        // RK4 with 1 ms steps or finer (gravity, drag, Magnus)
        const sub = Math.max(1, Math.ceil(dtp / 0.001)), h2 = dtp / sub, A = [0, 0];
        let vF = b.vF, vz = b.vz;
        for (let i = 0; i < sub; i++) {
          cuAccel(b, vF, vz, A); const ax1 = A[0], az1 = A[1];
          cuAccel(b, vF + 0.5 * h2 * ax1, vz + 0.5 * h2 * az1, A); const ax2 = A[0], az2 = A[1];
          cuAccel(b, vF + 0.5 * h2 * ax2, vz + 0.5 * h2 * az2, A); const ax3 = A[0], az3 = A[1];
          cuAccel(b, vF + h2 * ax3, vz + h2 * az3, A); const ax4 = A[0], az4 = A[1];
          b.F += (h2 / 6) * (vF + 2 * (vF + 0.5 * h2 * ax1) + 2 * (vF + 0.5 * h2 * ax2) + (vF + h2 * ax3));
          b.z += (h2 / 6) * (vz + 2 * (vz + 0.5 * h2 * az1) + 2 * (vz + 0.5 * h2 * az2) + (vz + h2 * az3));
          vF += (h2 / 6) * (ax1 + 2 * ax2 + 2 * ax3 + ax4);
          vz += (h2 / 6) * (az1 + 2 * az2 + 2 * az3 + az4);
        }
        b.vF = vF; b.vz = vz; b.rot -= b.spin * dtp;          // topspin = clockwise on screen
        b.trail.push([b.F, b.z]); if (b.trail.length > 26) b.trail.shift();
      }
    }
    const vb = cu.box || cu.region;
    cu.balls = cu.balls.filter((b) => b.phase !== 'flight' || (b.age < 0.6 && b.F < vb.f1 + 2 && b.z < vb.z1 + 4 && b.z > vb.z0 - 2));
    for (const f of cu.fx) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 30 * dt; f.life -= dt; }
    cu.fx = cu.fx.filter((f) => f.life > 0);
    // live readouts (10 per second)
    if (cu.t - cu.hudT > 0.1) {
      cu.hudT = cu.t;
      const on = cu.balls.find((b) => b.phase === 'rails'), onP = cu.balls.find((b) => b.phase === 'path'), fly = cu.balls.find((b) => b.phase === 'flight');
      $('cuRpm').textContent = fmt0(p.shooter) + ' rpm';
      $('cuRim').textContent = fmt0(run.vRim) + ' in/s';
      if (on) $('cuV').textContent = fmt0(on.v) + ' in/s · ' + (on.jam ? 'jammed' : 'under drum');
      else if (onP) $('cuV').textContent = fmt0(mk.ballSpeed) + ' in/s · ' + cuWhere(onP.s);
      else if (fly) $('cuV').textContent = fmt0(Math.hypot(fly.vF, fly.vz)) + ' in/s · in flight';
      else $('cuV').textContent = mk.ballSpeed > 0.2 ? '—' : 'intake off';
      const ge = $('cuGrip');
      if (run.grips) { ge.textContent = 'yes · gripped by drum'; ge.className = 'good'; }
      else { ge.textContent = run.vExit < 0.5 ? 'no · drum stopped' : 'no · drum too slow'; ge.className = 'bad'; }
      $('cuExit').textContent = run.vExit > 0.5 ? fmt0(run.vExit) + ' in/s · ' + p.launchAngle.toFixed(1) + '°' : '0 (drum stopped)';
      $('cuT').textContent = run.grips && Number.isFinite(run.T) ? (run.T * 1000).toFixed(1) + ' ms' : '—';
      cuSyncSpeed();
    }
  }

  // rotating spokes with motion-blur ghosts: ang = current angle (math convention, CCW +), vel = +1 CCW or -1 CW
  function cuSpokes(g, cx, cy, rp, ang, vel, n, blur, stroke, w, curve) {
    const G = blur > 0.05 ? 5 : 1, trail = Math.min(1.25, blur);
    g.lineCap = 'round';
    for (let j = G - 1; j >= 0; j--) {
      const a0 = ang - vel * trail * j / Math.max(1, G - 1);
      g.globalAlpha = j === 0 ? 1 : 0.36 * (1 - j / G);
      g.beginPath();
      for (let k = 0; k < n; k++) {
        const a = a0 + k * 6.2832 / n, c = curve || 0;
        g.moveTo(cx + Math.cos(a) * rp * 0.28, cy - Math.sin(a) * rp * 0.28);
        if (c) g.quadraticCurveTo(cx + Math.cos(a - vel * c * 0.5) * rp * 0.64, cy - Math.sin(a - vel * c * 0.5) * rp * 0.64,
          cx + Math.cos(a - vel * c) * rp * 0.93, cy - Math.sin(a - vel * c) * rp * 0.93);
        else g.lineTo(cx + Math.cos(a) * rp * 0.93, cy - Math.sin(a) * rp * 0.93);
      }
      g.strokeStyle = stroke; g.lineWidth = w; g.stroke();
    }
    g.globalAlpha = 1;
  }

  // turning mechanisms of the up-close view, drawn over the CAD cut and under the POLLEN: midtake motor rotor, shooter
  // motor rotor, the moving 155T belt, the 20T motor pulley, the 60T pulley and the 4 Simba's Wheel rollers.
  // Shown angular speed = real angular speed x time scale; fast parts get motion-blur ghosts.
  function cuMech(g) {
    const s = cu.view.s, fx = (F) => cu.view.ox + F * s, fz = (z) => cu.view.oy - z * s, wT = cu.warp;
    const mk = M.midtakeKin(p), run = cu.lastRun || M.launcherRun(p);
    const disc = (cx, cy, rp, c0, c1, c2) => {
      const gr = g.createRadialGradient(cx - rp * 0.35, cy - rp * 0.4, rp * 0.05, cx, cy, rp);
      gr.addColorStop(0, c0); gr.addColorStop(0.6, c1); gr.addColorStop(1, c2);
      g.beginPath(); g.arc(cx, cy, rp, 0, 6.2832); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(226,232,240,.5)'; g.lineWidth = Math.max(1, 0.022 * s); g.stroke();
    };
    // 1. motor rotors: midtake motor (team 312 rpm) and shooter motor (flywheel rpm)
    const rotor = (F, z, rp, ang, vel, w, cols, hub) => {
      const cx = fx(F), cy = fz(z);
      disc(cx, cy, rp, cols[0], cols[1], cols[2]);
      g.save(); g.beginPath(); g.arc(cx, cy, rp * 0.94, 0, 6.2832); g.clip();
      cuSpokes(g, cx, cy, rp, ang, vel, 6, w, cols[3], Math.max(1.4, rp * 0.11), 0.32);
      g.restore();
      g.beginPath(); g.arc(cx, cy, rp * 0.2, 0, 6.2832); g.fillStyle = hub; g.fill();
    };
    rotor(MT.motorPos[0], MT.motorPos[1], 0.46 * s, cu.motAng, -1, (mk.rollerRpm * Math.PI / 30) * wT * 0.045,
      ['#3a4658', '#1b2431', '#0a0e15', 'rgba(163,230,53,.85)'], '#cbd5e1');
    rotor(SH.motorPos[0], SH.motorPos[1], 0.44 * s, cu.shMotAng, 1, run.w * wT * 0.02,
      ['#4a3a55', '#241b2b', '#0d0911', 'rgba(248,250,252,.82)'], '#f5d0e6');
    // 2. belt 20T motor pulley -> 60T pulley on station 3: straight runs + wraps, moving teeth (dash offset)
    const bp = MT.belt, st3 = MT.rollerStations[bp.station], c1 = bp.motorPulley, r1 = bp.motorR, c2 = [st3[0], st3[1]], r2 = bp.rollerR;
    const dx = c2[0] - c1[0], dz = c2[1] - c1[1], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, nx = -uz, nz = ux;
    const sa = (r2 - r1) / d, ca = Math.sqrt(Math.max(0, 1 - sa * sa)), th = Math.atan2(uz, ux), al = Math.asin(sa);
    const aP = th + Math.PI / 2 + al, aM = th - Math.PI / 2 - al;
    const pt = (c, r, a) => [fx(c[0] + r * Math.cos(a)), fz(c[1] + r * Math.sin(a))];
    {
      const path = new Path2D(), q0 = pt(c2, r2, aM);
      path.moveTo(q0[0], q0[1]);
      path.arc(fx(c2[0]), fz(c2[1]), r2 * s, -aM, -aP, true);
      const q1 = pt(c1, r1, aP); path.lineTo(q1[0], q1[1]);
      path.arc(fx(c1[0]), fz(c1[1]), r1 * s, -aP, -aM, true);
      path.closePath();
      g.lineCap = 'butt'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(17,24,34,.95)'; g.lineWidth = Math.max(3.5, 0.105 * s); g.stroke(path);
      g.strokeStyle = 'rgba(148,163,184,.55)'; g.lineWidth = 1; g.stroke(path);
      g.strokeStyle = 'rgba(203,213,225,.6)'; g.lineWidth = Math.max(1.3, 0.03 * s);
      g.setLineDash([Math.max(2.6, 0.075 * s), Math.max(2.2, 0.065 * s)]);
      g.lineDashOffset = -cu.beltOff * s;
      g.stroke(path);
      g.setLineDash([]); g.lineDashOffset = 0;
    }
    // 3. 20T motor pulley and 60T pulley ring (teeth: short radial ticks turning with the pulley)
    {
      const cx = fx(c1[0]), cy = fz(c1[1]), rp = r1 * s;
      disc(cx, cy, rp, '#94a3b8', '#475569', '#1e293b');
      g.save(); g.translate(cx, cy);
      g.beginPath();
      for (let k = 0; k < 5; k++) { const a = cu.pulAng + k * 6.2832 / 5; g.moveTo(Math.cos(a) * rp * 0.18, -Math.sin(a) * rp * 0.18); g.lineTo(Math.cos(a) * rp * 0.82, -Math.sin(a) * rp * 0.82); }
      g.strokeStyle = 'rgba(15,23,42,.85)'; g.lineWidth = Math.max(1.4, rp * 0.2); g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.arc(0, 0, rp * 0.2, 0, 6.2832); g.fillStyle = '#e2e8f0'; g.fill();
      g.restore();
    }
    {
      const cx = fx(c2[0]), cy = fz(c2[1]), rp2 = r2 * s, rp1 = st3[2] * s;
      g.beginPath(); g.arc(cx, cy, rp2, 0, 6.2832); g.arc(cx, cy, rp1, 0, 6.2832, true);
      g.fillStyle = 'rgba(51,65,85,.92)'; g.fill('evenodd');
      g.beginPath();
      for (let k = 0; k < 28; k++) { const a = cu.pulAng + k * 6.2832 / 28; g.moveTo(cx + Math.cos(a) * rp2 * 0.9, cy - Math.sin(a) * rp2 * 0.9); g.lineTo(cx + Math.cos(a) * rp2, cy - Math.sin(a) * rp2); }
      g.strokeStyle = 'rgba(203,213,225,.7)'; g.lineWidth = Math.max(1, rp2 * 0.045); g.stroke();
      g.beginPath(); g.arc(cx, cy, rp2, 0, 6.2832); g.strokeStyle = 'rgba(203,213,225,.6)'; g.lineWidth = Math.max(1, 0.02 * s); g.stroke();
    }
    // 4. the 4 Simba's Wheel rollers (station 1 behind the cut plane, stations 2..4 cut): dark rubber + lime spokes
    MT.rollerStations.forEach((st, i) => {
      const cx = fx(st[0]), cy = fz(st[1]), rp = st[2] * s, w = (mk.surface / st[2]) * wT;
      disc(cx, cy, rp, '#3d4757', '#1d2530', '#090d14');
      g.save(); g.beginPath(); g.arc(cx, cy, rp * 0.92, 0, 6.2832); g.clip();
      cuSpokes(g, cx, cy, rp, cu.rollAng[i], -1, 5, w * 0.045, 'rgba(163,230,53,.85)', Math.max(1.4, rp * 0.13), 0.3);
      g.restore();
      g.beginPath(); g.arc(cx, cy, rp * 0.26, 0, 6.2832); g.fillStyle = '#cbd5e1'; g.fill();
      g.beginPath(); g.arc(cx, cy, rp * 0.11, 0, 6.2832); g.fillStyle = '#334155'; g.fill();
      if (w > 4) { g.beginPath(); g.arc(cx, cy, rp * 0.96, 0, 6.2832); g.strokeStyle = `rgba(163,230,53,${Math.min(0.4, w * 0.01).toFixed(3)})`; g.lineWidth = Math.max(1.6, rp * 0.1); g.stroke(); }
    });
  }

  // one POLLEN in the up-close view: shaded ball with rotating dimples and rim fuzz so the spin is visible;
  // on the Launch Ramp it is stretched along the groove circle and the drum (drawn over it) presses 0.254 in into the ball
  function cuBall(g, b) {
    const s = cu.view.s, fx = (F) => cu.view.ox + F * s, fz = (z) => cu.view.oy - z * s, R = rb(), rp = R * s, rot = b.rot || 0;
    let F, z;
    if (b.phase === 'path') { const q = M.pathAt(b.s); F = q[0]; z = q[1]; }
    else if (b.phase === 'rails') { F = SH.flywheelPos[0] + SH.ballR * Math.cos(b.phi); z = SH.flywheelPos[1] + SH.ballR * Math.sin(b.phi); }
    else { F = b.F; z = b.z; }
    const cx = fx(F), cy = fz(z);
    const squeezed = b.phase === 'rails';
    const rotE = squeezed ? Math.atan2(-Math.cos(b.phi), -Math.sin(b.phi)) : 0;     // screen direction of the tangent
    const rx = squeezed ? rp * 1.06 : rp, ry = squeezed ? rp * 0.95 : rp;
    // contact shadow + soft glow so the POLLEN reads over the busy CAD lines
    const shd = g.createRadialGradient(cx + rp * 0.12, cy + rp * 0.3, rp * 0.1, cx + rp * 0.12, cy + rp * 0.3, rp * 1.15);
    shd.addColorStop(0, 'rgba(0,0,0,.5)'); shd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = shd; g.beginPath(); g.arc(cx + rp * 0.12, cy + rp * 0.3, rp * 1.15, 0, 6.2832); g.fill();
    const gl = g.createRadialGradient(cx, cy, rp * 0.5, cx, cy, rp * 2);
    gl.addColorStop(0, squeezed ? 'rgba(253,224,71,.34)' : 'rgba(253,224,71,.2)'); gl.addColorStop(1, 'rgba(253,224,71,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, rp * 2, 0, 6.2832); g.fill();
    g.save();
    g.beginPath(); g.ellipse(cx, cy, rx, ry, rotE, 0, 6.2832);
    const gr = g.createRadialGradient(cx - rp * 0.36, cy - rp * 0.42, rp * 0.08, cx, cy, rp * 1.02);
    gr.addColorStop(0, '#fffbe6'); gr.addColorStop(0.3, '#ffe45c'); gr.addColorStop(0.72, '#f0b400'); gr.addColorStop(1, '#8a5a00');
    g.fillStyle = gr; g.fill();
    g.clip();
    for (let k = 0; k < 7; k++) {
      const a = rot + k * 6.2832 / 7, rr = k % 2 ? 0.5 : 0.78;
      g.beginPath(); g.arc(cx + Math.cos(a) * rp * rr, cy - Math.sin(a) * rp * rr, rp * (k % 2 ? 0.1 : 0.14), 0, 6.2832);
      g.fillStyle = 'rgba(150,92,0,.32)'; g.fill();
    }
    g.strokeStyle = 'rgba(255,236,150,.5)'; g.lineWidth = Math.max(1, rp * 0.03);
    g.beginPath();
    for (let k = 0; k < 26; k++) { const a = k * 6.2832 / 26 + rot * 0.5; g.moveTo(cx + Math.cos(a) * rp * 0.9, cy - Math.sin(a) * rp * 0.9); g.lineTo(cx + Math.cos(a) * rp * 1.05, cy - Math.sin(a) * rp * 1.05); }
    g.stroke();
    g.restore();
    g.beginPath(); g.ellipse(cx, cy, rx, ry, rotE, 0, 6.2832); g.strokeStyle = 'rgba(90,52,6,.85)'; g.lineWidth = Math.max(1, rp * 0.035); g.stroke();
    g.beginPath(); g.ellipse(cx - rp * 0.3, cy - rp * 0.38, rp * 0.3, rp * 0.17, -0.6, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.32)'; g.fill();
    // spin arrow in flight: clockwise = topspin
    if (b.phase === 'flight' && rp > 12) {
      g.beginPath(); g.arc(cx, cy, rp * 1.3, -0.9, 1.4); g.strokeStyle = 'rgba(255,236,150,.75)'; g.lineWidth = Math.max(1.4, rp * 0.07); g.lineCap = 'round'; g.stroke();
      const ae = 1.4, ax = cx + Math.cos(ae) * rp * 1.3, ay = cy + Math.sin(ae) * rp * 1.3;
      g.beginPath(); g.moveTo(ax + rp * 0.2, ay + rp * 0.05); g.lineTo(ax - rp * 0.04, ay - rp * 0.2); g.lineTo(ax - rp * 0.14, ay + rp * 0.16); g.closePath(); g.fillStyle = 'rgba(255,236,150,.85)'; g.fill();
    }
  }

  // the drum / flywheel in the up close: opaque metallic disc over the CAD cut circle, with rotating impeller blades,
  // rim ring and bolt circle + motion-blur ghosts (blur grows with the shown angular speed)
  function cuDrum(g) {
    const s = cu.view.s, fx = (F) => cu.view.ox + F * s, fz = (z) => cu.view.oy - z * s;
    const rp = SH.drumR * s, cx = fx(SH.flywheelPos[0]), cy = fz(SH.flywheelPos[1]);
    const wShow = cu.lastRun ? Math.abs(cu.lastRun.w * cu.warp) : 0, trail = Math.min(1.5, wShow * 0.05);
    g.save();
    let gr = g.createRadialGradient(cx, cy, rp * 0.55, cx, cy, rp * 1.95);
    gr.addColorStop(0, 'rgba(244,114,182,.26)'); gr.addColorStop(1, 'rgba(244,114,182,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rp * 1.95, 0, 6.2832); g.fill();
    gr = g.createRadialGradient(cx - rp * 0.35, cy - rp * 0.4, rp * 0.05, cx, cy, rp);
    gr.addColorStop(0, '#fbd0e4'); gr.addColorStop(0.32, '#cf6a9c'); gr.addColorStop(0.7, '#75264f'); gr.addColorStop(1, '#2b0f21');
    g.beginPath(); g.arc(cx, cy, rp, 0, 6.2832); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(255,205,232,.95)'; g.lineWidth = Math.max(1.5, 0.03 * s); g.stroke();
    g.beginPath(); g.arc(cx, cy, rp, 0, 6.2832); g.clip();
    for (let j = 5; j >= 0; j--) {
      const a0 = cu.drumAng - trail * j / 5;
      g.globalAlpha = j === 0 ? 1 : [0, 0.36, 0.24, 0.16, 0.1, 0.05][j];
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = a0 + k * Math.PI / 3;
        const p0 = [cx + Math.cos(a) * rp * 0.34, cy - Math.sin(a) * rp * 0.34];
        const c1 = [cx + Math.cos(a + 0.1) * rp * 0.58, cy - Math.sin(a + 0.1) * rp * 0.58];
        const c2 = [cx + Math.cos(a + 0.3) * rp * 0.76, cy - Math.sin(a + 0.3) * rp * 0.76];
        const p1 = [cx + Math.cos(a + 0.42) * rp * 0.86, cy - Math.sin(a + 0.42) * rp * 0.86];
        g.moveTo(p0[0], p0[1]); g.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p1[0], p1[1]);
      }
      g.strokeStyle = 'rgba(255,218,240,.82)'; g.lineWidth = Math.max(1.3, rp * 0.055); g.lineCap = 'round'; g.stroke();
    }
    g.globalAlpha = 1;
    g.beginPath(); g.arc(cx, cy, rp * 0.9, 0, 6.2832); g.strokeStyle = 'rgba(255,224,242,.5)'; g.lineWidth = Math.max(1, rp * 0.028); g.stroke();
    for (let k = 0; k < 8; k++) {
      const a = cu.drumAng + k * Math.PI / 4;
      g.beginPath(); g.arc(cx + Math.cos(a) * rp * 0.74, cy - Math.sin(a) * rp * 0.74, rp * 0.055, 0, 6.2832);
      g.fillStyle = 'rgba(30,8,22,.85)'; g.fill();
    }
    g.restore();
    g.beginPath(); g.arc(cx, cy, rp * 0.16, 0, 6.2832); g.fillStyle = 'rgba(12,7,16,.92)'; g.fill();
    g.strokeStyle = 'rgba(255,220,240,.9)'; g.lineWidth = Math.max(1.2, 0.025 * s); g.stroke();
  }

  function cuDraw() {
    if (!cu.open || !cu.cv) return;
    const g = cu.ctx, Wc = cu.W, Hc = cu.H, box = cu.box || cu.region, s = cu.view.s;
    const fx = (F) => cu.view.ox + F * s, fz = (z) => cu.view.oy - z * s;
    g.setTransform(cu.dpr, 0, 0, cu.dpr, 0, 0);
    const bg = g.createRadialGradient(Wc * 0.5, Hc * 0.45, 40, Wc * 0.5, Hc * 0.5, Math.max(Wc, Hc) * 0.75);
    bg.addColorStop(0, '#0c1524'); bg.addColorStop(1, '#05070b');
    g.fillStyle = bg; g.fillRect(0, 0, Wc, Hc);
    // 1-inch grid
    g.strokeStyle = 'rgba(125,180,255,.05)'; g.lineWidth = 1; g.beginPath();
    for (let F = Math.ceil(box.f0); F <= box.f1; F++) { const x = Math.round(fx(F)) + 0.5; g.moveTo(x, 0); g.lineTo(x, Hc); }
    for (let z = Math.ceil(box.z0); z <= box.z1; z++) { const y = Math.round(fz(z)) + 0.5; g.moveTo(0, y); g.lineTo(Wc, y); }
    g.stroke();
    // floor under the robot and the intake: darker below z = 0, thin floor line
    const fy = Math.round(fz(0)) + 0.5;
    g.fillStyle = 'rgba(2,5,9,.5)'; g.fillRect(0, fy, Wc, Hc - fy);
    g.strokeStyle = 'rgba(203,213,225,.3)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, fy); g.lineTo(Wc, fy); g.stroke();
    // 2. the CAD cut at close-up scale (whole robot: static layers + hatched cut faces)
    const img = cadStatic(s, cu.dpr, box, true);
    g.drawImage(img.cv, fx(box.f0), fz(box.z1), img.w, img.h);
    // 2b. turning mechanisms over the CAD cut: motor rotors, belt, pulleys, Simba's Wheel rollers
    cuMech(g);
    // 3. ball trails (speed streaks)
    for (const b of cu.balls) {
      if (!b.trail || b.trail.length < 2) continue;
      for (let i = 1; i < b.trail.length; i++) {
        const a = i / b.trail.length, p0 = b.trail[i - 1], p1 = b.trail[i];
        g.strokeStyle = `rgba(253,224,71,${(0.5 * a).toFixed(3)})`; g.lineWidth = Math.max(1.5, rb() * s * 1.5 * a); g.lineCap = 'round';
        g.beginPath(); g.moveTo(fx(p0[0]), fz(p0[1])); g.lineTo(fx(p1[0]), fz(p1[1])); g.stroke();
      }
    }
    // 4. balls on the hook and on the rails (the drum disc follows and covers the squeezed inner side)
    for (const b of cu.balls) if (b.phase === 'path' || b.phase === 'rails') cuBall(g, b);
    // 5. drum / flywheel
    cuDrum(g);
    // 6. nip sparks / fuzz
    for (const f of cu.fx) {
      const a = Math.max(0, f.life / f.max);
      g.fillStyle = `rgba(255,228,140,${(0.8 * a).toFixed(3)})`;
      g.beginPath(); g.arc(f.x, f.y, f.r * (0.6 + 0.4 * a), 0, 6.2832); g.fill();
    }
    // 7. the movable hood group (hood plates, rack gear, rail ends) at the slider angle, on top of the CAD cut (Launch Ramp fixed)
    cadHood(g, cu.view.ox, cu.view.oy, s, { outA: 0.62, outW: 1.6, visA: 1, visW: 2.1, glow: 10 });
    // 8. balls in flight + hood-lip flash
    for (const b of cu.balls) if (b.phase === 'flight') cuBall(g, b);
    // 9. small call-outs (dark shadow so they read over the CAD lines)
    const lab = (txt, F, z, col, align) => {
      g.save();
      g.font = `700 ${Math.max(10, Math.min(12.5, 0.2 * s))}px ${MONO}`; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle';
      g.shadowColor = 'rgba(2,6,12,.95)'; g.shadowBlur = 5;
      g.fillText(txt, fx(F), fz(z));
      g.restore();
    };
    const fw = SH.flywheelPos, th = p.launchAngle * D2R, lipX = fw[0] + SH.ballR * Math.cos(th - Math.PI / 2), lipZ = fw[1] + SH.ballR * Math.sin(th - Math.PI / 2);
    lab('ball-guide rails', fw[0] + 4.35 * Math.cos(-0.95), fw[1] + 4.35 * Math.sin(-0.95) - 0.42, 'rgba(249,168,212,.9)', 'center');
    lab('hood plate', fw[0] + 3.15 * Math.cos(-0.3), fw[1] + 3.15 * Math.sin(-0.3) + 0.42, 'rgba(249,168,212,.9)', 'center');
    lab('ball-guide hook', 0.2, 9.45, 'rgba(249,168,212,.85)', 'right');
    lab('drum ⌀ ' + SH.flywheelDia.toFixed(2) + ' in', fw[0] - 1.45, fw[1] - 0.32, 'rgba(255,214,238,.92)', 'right');
    lab('ramp exit · launch ' + p.launchAngle.toFixed(1) + '°', lipX + 0.25, lipZ - 0.1, 'rgba(253,224,71,.95)', 'left');
    lab('shaft', fw[0] + 0.22, fw[1] + 0.22, 'rgba(255,255,255,.6)', 'left');
    lab('shooter motor', SH.motorPos[0], SH.motorPos[1] + 0.88, 'rgba(244,114,182,.85)', 'center');
    lab("Simba's Wheel rollers", 6.95, 4.9, 'rgba(163,230,53,.85)', 'left');
    lab('belt', 1.05, 3.82, 'rgba(163,230,53,.8)', 'left');
    lab('midtake motor', MT.motorPos[0], MT.motorPos[1] - 0.98, 'rgba(163,230,53,.85)', 'center');
    lab('chute', 1.5, 2.3, 'rgba(163,230,53,.75)', 'right');
    lab('Ramp Plate', 4.3, 0.45, 'rgba(163,230,53,.85)', 'center');
    lab('turret deck', -3.1, 6.98, 'rgba(103,232,249,.8)', 'center');
    lab('drive motor', 0.0, 0.36, 'rgba(251,191,36,.85)', 'center');
  }

  function resizeCu() {
    const cv = cu.cv; if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const q = Math.min(2, devicePixelRatio || 1);
    cu.W = w; cu.H = h; cu.dpr = q;
    if (cv.width !== Math.round(w * q) || cv.height !== Math.round(h * q)) { cv.width = Math.round(w * q); cv.height = Math.round(h * q); }
    // height-fit to the launcher region; on wide screens the view also shows the whole robot around it (same scale)
    const R = cu.region, zh = R.z1 - R.z0, fwMin = R.f1 - R.f0, fc = (R.f0 + R.f1) / 2;
    const s = Math.min(h / zh, w / fwMin) * 0.94, fh = w / (2 * s);
    cu.box = { f0: fc - fh, f1: fc + fh, z0: R.z0, z1: R.z1 };
    cu.view.s = s;
    cu.view.ox = w / 2 - fc * s;
    cu.view.oy = h / 2 + ((R.z0 + R.z1) / 2) * s;
  }

  function openCloseup() {
    if (!cu.cv) { cu.cv = $('cuCv'); cu.ctx = cu.cv.getContext('2d'); }
    cu.open = true;
    $('closeup').hidden = false;
    document.body.style.overflow = 'hidden';
    cu.hudT = -1;
    resizeCu();
    $('cuAuto').checked = cu.auto;
    cuSyncSpeed();
    try { $('cuClose').focus({ preventScroll: true }); } catch (e) { /* old browsers */ }
  }
  function closeCloseup() {
    cu.open = false;
    $('closeup').hidden = true;
    document.body.style.overflow = '';
    cu.balls = []; cu.fx = []; cu.warp = cu.auto ? cu.autoFast : cu.speed; cu.t = 0; cu.nextSpawn = 0.3;
  }

  // ============================ scene canvas ============================
  const cv = $('view'), ctx = cv.getContext('2d');
  const VY0 = -0.75, VZTOP = 69.0, WORLD_W = 101.5, ASPECT = 0.71;
  let W = 0, H = 0, U = 1;
  const X = (y) => (y - VY0) * U;
  const Z = (z) => (VZTOP - z) * U;
  function size() {
    const w = cv.clientWidth; if (!w) return;
    W = w; H = Math.round(w * ASPECT); U = W / WORLD_W;
    const dpr = devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px';
    draw(); drawChart();
  }

  function drawFloor(g) {
    const zf = Z(0);
    g.fillStyle = 'rgba(148,163,184,.10)'; g.fillRect(0, zf, W, Math.max(2, 0.5 * U));
    lineSeg(g, 0, zf, W, zf, 'rgba(226,232,240,.5)', 1.5);
    for (let y = 12; y <= 96; y += 12) {
      const x = X(y);
      lineSeg(g, x, zf + 1, x, zf + 6, 'rgba(226,232,240,.35)', 1);
      if (x < W - 10) label(g, y + '"', x, zf + 14, 'rgba(255,255,255,.42)', 10, 'center', 600, MONO);
    }
    const xw = X(1.33);
    g.fillStyle = 'rgba(226,232,240,.12)'; g.fillRect(0, 0, xw, zf);
    lineSeg(g, xw, 0, xw, zf, 'rgba(226,232,240,.38)', 1.4);
    g.save(); g.translate(10, Z(56)); g.rotate(-Math.PI / 2); label(g, 'AUDIENCE', 0, 0, 'rgba(255,255,255,.42)', 10, 'center', 700, MONO); g.restore();
  }

  function drawAnnotations(g) {
    if (W < 560) return;
    const px = X(MANUAL.pivotY), pz = Z(MANUAL.pivotZ);
    lineSeg(g, px, pz, X(46.5), pz, 'rgba(255,255,255,.15)', 1, [3, 4]);
    label(g, 'pivot 43.95 in', X(46.5) - 2, pz + 9, 'rgba(255,255,255,.44)', 10, 'right', 600, MONO);
    if (!sim.tip && sim.hive.state === 0) {
      const gg = M.hiveGeometry();
      for (const [pt, txt] of [[gg.flat, '53.5 in'], [gg.peak, '66.0 in']]) {
        lineSeg(g, X(pt[0]), Z(pt[1]), X(44.5), Z(pt[1]), 'rgba(255,255,255,.12)', 1, [3, 4]);
        label(g, txt, X(44.5) - 2, Z(pt[1]) + 9, 'rgba(255,255,255,.42)', 10, 'right', 600, MONO);
      }
    }
  }

  const SCAT = [[0.08, 0], [2.86, 0], [5.64, 0], [1.47, 2.45], [4.25, 2.45], [2.86, 4.9], [0.7, 2.45], [3.5, 2.45], [2.4, 4.9], [5.0, 2.45], [1.2, 4.9], [3.9, 4.9]];

  function drawHive(g) {
    const gg = M.hiveGeometry(), Hh = MANUAL.openH, phi = sim.phi, rO = gg.rOuter, rI = gg.rInner;
    const rbU = Math.max(3, rb() * U * 0.94);
    const P = (s, t) => { const w = M.bodyToWorld(s, t, phi); return [X(w[0]), Z(w[1])]; };
    const pv = [X(MANUAL.pivotY), Z(MANUAL.pivotZ)];
    for (const by of [MANUAL.frameBaseY0, MANUAL.frameBaseY1]) {
      const bx = X(by), bz = Z(0);
      lineSeg(g, bx, bz, pv[0], pv[1], 'rgba(148,163,184,.4)', Math.max(2.5, 1.0 * U));
      lineSeg(g, bx, bz, pv[0], pv[1], 'rgba(7,11,18,.92)', Math.max(1, 0.48 * U));
      g.fillStyle = 'rgba(148,163,184,.5)'; g.fillRect(bx - 1.6 * U, Z(0.8), 3.2 * U, 0.8 * U);
    }
    const quad = (list, fill, stroke, lw, dash) => {
      g.beginPath(); list.forEach((q, i) => { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
    };
    quad([P(-rO, 0), P(rO, 0), P(rO, Hh), P(-rO, Hh)], 'rgba(148,163,184,.07)', 'rgba(203,213,225,.55)', 1.4);
    quad([P(-rI, 0), P(rI, 0), P(rI, Hh), P(-rI, Hh)], 'rgba(255,255,255,.045)', 'rgba(148,163,184,.3)', 1);
    // Up-facing CELL at the current rotation (M.upCell): in a tip the highlight stays on the filled CELL while it goes
    // down, and moves to the other CELL when its mouth normal passes horizontal (halfway through the rock).
    const upSign = M.upCell(phi), downSign = -upSign;
    quad([P(downSign * rI, 0), P(downSign * rO, 0), P(downSign * rO, Hh), P(downSign * rI, Hh)], 'rgba(100,116,139,.14)', 'rgba(148,163,184,.42)', 1, [4, 4]);
    {
      const dc = P(downSign * (rI + rO) / 2, Hh / 2);
      label(g, 'CELL (down)', dc[0], dc[1], 'rgba(148,163,184,.6)', 9.5, 'center', 700);
    }
    const upList = [P(upSign * rI, 0), P(upSign * rO, 0), P(upSign * rO, Hh), P(upSign * rI, Hh)];
    const cc = P(upSign * (rI + rO) / 2, Hh / 2);
    g.save(); g.beginPath(); upList.forEach((q, i) => { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.clip();
    const grd = g.createRadialGradient(cc[0], cc[1], 2, cc[0], cc[1], Math.max(30, rO * U * 0.8));
    grd.addColorStop(0, 'rgba(74,222,128,.26)'); grd.addColorStop(1, 'rgba(74,222,128,.05)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.restore();
    g.beginPath(); upList.forEach((q, i) => { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath();
    g.strokeStyle = '#4ade80'; g.lineWidth = 1.8; g.stroke();
    if (!sim.tip) {
      if (sim.hive.contents.length <= 2) {
        label(g, 'OPEN CELL', cc[0], cc[1] - 6 - (sim.hive.contents.length ? 16 : 0), 'rgba(200,255,222,.92)', 10, 'center', 800);
        label(g, sim.hive.state === 0 ? 'audience side' : 'far side', cc[0], cc[1] + 8 - (sim.hive.contents.length ? 16 : 0), 'rgba(200,255,222,.62)', 9.5, 'center', 600);
      }
      const op = M.opening(sim.hive.state, rb());
      const O = (s) => [X(op.A[0] + op.t[0] * s), Z(op.A[1] + op.t[1] * s)];
      const a = O(0), b = O(Hh), m1 = O(op.sMin), m2 = O(op.sMax);
      lineSeg(g, a[0], a[1], b[0], b[1], 'rgba(4,8,12,.9)', 6);
      lineSeg(g, a[0], a[1], m1[0], m1[1], 'rgba(251,113,133,.9)', 3.4);
      lineSeg(g, m1[0], m1[1], m2[0], m2[1], '#86efac', 3.6);
      lineSeg(g, m2[0], m2[1], b[0], b[1], 'rgba(251,113,133,.9)', 3.4);
      sim.hive.contents.forEach((c, i) => {
        const q = SCAT[i % SCAT.length];
        const sg2 = c.sgn || (sim.hive.state === 0 ? 1 : -1);
        const w = M.bodyToWorld(sg2 * (Math.abs(c.s) + q[0]), c.t + q[1], M.hivePhi(sim.hive.state));
        pollen(g, X(w[0]), Z(w[1]), rbU);
      });
    }
    drawSpill(g);
    circ(g, pv[0], pv[1], Math.max(3, 1.0 * U), '#0a0e16', 'rgba(203,213,225,.8)', 1.6);
    circ(g, pv[0], pv[1], 1.6, 'rgba(203,213,225,.8)');
  }

  function drawPreview(g) {
    const s = cache.shot; if (!s || sim.tip) return;
    const ok = s.zone === 'score', tr = s.trace;
    g.beginPath(); tr.forEach((q, i) => { const x = X(q[1]), y = Z(q[2]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.strokeStyle = ok ? 'rgba(74,222,128,.58)' : 'rgba(251,113,133,.48)'; g.lineWidth = 1.7; g.lineJoin = 'round'; g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]);
    const mk = ok ? s.cross : (s.hit || s.cross);
    if (mk) {
      const cx = X(mk.y), cy = Z(mk.z);
      circ(g, cx, cy, rb() * U, null, ok ? '#4ade80' : '#fb7185', 1.8);
      const gg = M.hiveGeometry();
      const lx = clamp(cx + gg.u0[0] * U * 3.6, 52, W - 52), ly = clamp(cy - gg.u0[1] * U * 3.6, 14, H - 24);
      const rimZ = s.zone === 'lowRim' || s.zone === 'highRim';
      const txt = ok ? 'CLEARS ' + s.margin.toFixed(1) + ' in' : zoneShort(s) + (rimZ && s.gap != null ? '  ' + sgn(s.gap) + ' in' : '');
      label(g, txt, lx, ly, ok ? '#86efac' : '#fda4af', 11.5, 'center', 800);
    } else {
      const e = tr[tr.length - 1];
      label(g, 'SHORT', clamp(X(e[1]), 28, W - 28), clamp(Z(e[2]) - 14, 14, H - 10), '#fda4af', 11.5, 'center', 800);
    }
  }

  function traceAt(tr, age) {
    if (age <= 0) return [tr[0][1], tr[0][2]];
    let i = tr.length - 1;
    for (let k = 0; k < tr.length; k++) if (tr[k][0] > age) { i = k; break; }
    if (i === 0) return [tr[0][1], tr[0][2]];
    if (tr[i][0] <= age) return [tr[i][1], tr[i][2]];
    const a = tr[i - 1], b = tr[i], f = (age - a[0]) / Math.max(1e-9, b[0] - a[0]);
    return [a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
  }

  function drawBalls(g) {
    const L = M.midtakePath().length;
    let wi = 0;
    const rp = Math.max(2.5, rb() * U * 0.94);
    for (const b of sim.balls) {
      if (b.kind === 'path' || b.kind === 'wait') {
        let sa = b.s;
        if (b.kind === 'wait') { sa = Math.max(0, L - wi * 1.75); wi++; }
        const q = M.pathAt(sa);
        pollen(g, X(p.robotY + q[0]), Z(q[1]), rp);
      }
    }
    for (const b of sim.balls) {
      if (b.kind !== 'flight') continue;
      const tr = b.shot.trace, age = sim.t - b.t0;
      g.beginPath(); let started = false;
      for (const q of tr) { if (q[0] > age) break; const x = X(q[1]), y = Z(q[2]); if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y); }
      const pos = traceAt(tr, age);
      if (!started) g.moveTo(X(pos[0]), Z(pos[1])); else g.lineTo(X(pos[0]), Z(pos[1]));
      g.strokeStyle = 'rgba(253,224,71,.85)'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
      pollen(g, X(pos[0]), Z(pos[1]), rp);
    }
  }

  function draw() {
    if (!W) return;
    const g = ctx, dpr = devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#060a11'); bg.addColorStop(0.7, '#0a1019'); bg.addColorStop(1, '#0c121c');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(125,180,255,.055)'; g.lineWidth = 1; g.beginPath();
    for (let y = 12; y < 100; y += 12) { const x = Math.round(X(y)) + 0.5; g.moveTo(x, 0); g.lineTo(x, H); }
    for (let z = 0; z < 70; z += 12) { const yy = Math.round(Z(z)) + 0.5; g.moveTo(0, yy); g.lineTo(W, yy); }
    g.stroke();
    drawFloor(g);
    drawAnnotations(g);
    drawHive(g);
    drawPreview(g);
    drawBalls(g);
    const rx = X(p.robotY);
    lineSeg(g, rx, Z(0), rx, Z(16.2), 'rgba(255,255,255,.16)', 1, [3, 4]);
    label(g, p.robotY.toFixed(1) + ' in', clamp(rx, 30, W - 30), Z(16.2) - 9, 'rgba(255,255,255,.62)', 10.5, 'center', 600, MONO);
    drawRobot(g, rx, Z(0), U, false);
    if (sim.flash) {
      const k = (sim.t - sim.flash.t) / 1.7;
      if (k < 1) label(g, sim.flash.text, X(40), Z(6.5) - k * 10, `rgba(134,239,172,${(1 - k).toFixed(3)})`, 17, 'center', 800);
      else sim.flash = null;
    }
    if (!sim.feed && !sim.tip && W >= 560) label(g, 'drag the robot to move it', W - 12, 17, 'rgba(255,255,255,.34)', 10, 'right', 600);
  }

  // ============================ robot close-up canvas ============================
  const dcv = $('detail'), dctx = dcv.getContext('2d');
  function drawDetail() {
    const w = dcv.clientWidth, h = dcv.clientHeight; if (!w || !h) return;
    const dpr = devicePixelRatio || 1;
    if (dcv.width !== Math.round(w * dpr) || dcv.height !== Math.round(h * dpr)) { dcv.width = Math.round(w * dpr); dcv.height = Math.round(h * dpr); }
    const g = dctx; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#060a11'); bg.addColorStop(1, '#0b111b'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(125,180,255,.05)'; g.lineWidth = 1; g.beginPath();
    for (let x = 11; x < w; x += 22) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); }
    for (let y = 11; y < h; y += 22) { g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); }
    g.stroke();
    // the same CAD cut-in-half drawing as the scene, bigger (click opens the up-close launcher view)
    const s = Math.min(w / (CAD_BOX.f1 - CAD_BOX.f0 + 1.2), h / (CAD_BOX.z1 - CAD_BOX.z0 + 0.25));
    const tx = w / 2 - ((CAD_BOX.f0 + CAD_BOX.f1) / 2) * s, ty = h / 2 + ((CAD_BOX.z0 + CAD_BOX.z1) / 2) * s;
    lineSeg(g, 0, ty, w, ty, 'rgba(226,232,240,.3)', 1.2);
    drawRobot(g, tx, ty, s, true);
    const L2 = (F, z) => [tx + F * s, ty - z * s];
    const chip = (txt, x, y, align, col, tg) => {
      g.font = `700 9.5px ${MONO}`;
      const tw = g.measureText(txt).width + 10, bx = align === 'right' ? x - tw : x, by = y - 8;
      g.fillStyle = 'rgba(3,8,14,.86)'; g.fillRect(bx, by, tw, 16);
      g.strokeStyle = col; g.globalAlpha = 0.45; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, tw - 1, 15); g.globalAlpha = 1;
      g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, bx + 5, y + 0.6);
      if (tg) { const cx = clamp(tg[0], bx, bx + tw), cy = clamp(tg[1], by, by + 16); lineSeg(g, cx, cy, tg[0], tg[1], col, 1, [1.5, 2.5]); }
    };
    const fw = SH.flywheelPos;
    chip('CAD CUT IN HALF · plane x = 0 · hood ' + p.hoodAngle.toFixed(1) + '°', 10, 17, 'left', '#e2e8f0', null);
    chip('SHOOTER EM1 · ' + fmt0(p.shooter) + ' rpm', 10, h - 14, 'left', '#f9a8d4', L2(fw[0] + 0.9, fw[1] - 0.9));
    chip('drum ⌀ ' + SH.flywheelDia.toFixed(2) + ' in · ramp ' + p.launchAngle.toFixed(0) + '°', w - 10, h - 14, 'right', '#e2e8f0', null);
  }

  // ============================ simulation ============================
  // Tip animation: the HIVE rocks from one stable state to the other (M.hivePhi, 2*alpha). The filled CELL goes
  // down on its side: its POLLEN rolls to the mouth and falls out to the TILES. sim.tip.balls = the POLLEN that were
  // in the filled CELL: each one rolls out (body fraction e0 .. e1) and then falls freely; a POLLEN that has landed
  // stays on the floor (sim.spill) until Reset HIVE.
  const TIP_SEC = 2.0, TIP_G = 386.09;
  function drawSpill(g) {
    const rbU = Math.max(3, rb() * U * 0.94);
    for (const b of sim.spill) pollen(g, X(b.y), Z(b.z), rbU);
    const T = sim.tip; if (!T) return;
    const f = Math.min(1, T.t / T.dur), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
    for (const b of T.balls) {
      let w;
      if (e <= b.e0) w = M.bodyToWorld(b.s0, b.t, sim.phi);
      else if (e < b.e1) w = M.bodyToWorld(b.s0 + (b.s1 - b.s0) * (e - b.e0) / (b.e1 - b.e0), b.t, sim.phi);
      else {
        const tau = (e - b.e1) * T.dur;
        let y = b.y0 + b.vy * tau, z = b.z0 + b.vz * tau - 0.5 * TIP_G * tau * tau;
        if (z <= b.zL) { y = b.yL; z = b.zL; }
        w = [y, z];
      }
      pollen(g, X(w[0]), Z(w[1]), rbU);
    }
  }
  function startTip(balls) {
    const gg = M.hiveGeometry(), Hh = MANUAL.openH, rO = gg.rOuter, rb0 = rb();
    const from = sim.phi, to = M.hivePhi(sim.hive.state), sgn = sim.hive.state === 1 ? 1 : -1;   // sgn: the CELL that was up, now going down
    const nb = (balls || []).length;
    const list = (balls || []).map((c, i) => {
      const q = SCAT[i % SCAT.length], t = Math.max(1.05 * rb0, Math.min(Hh - 1.05 * rb0, c.t + q[1]));
      const s0 = sgn * (Math.abs(c.s) + q[0]), s1 = sgn * (rO - rb0);
      const e0 = 0.42 + 0.03 * i, e1 = 0.5 + 0.03 * i;                      // body fraction: roll-out starts .. leaves the mouth
      const ph = from + e1 * (to - from), cp = Math.cos(ph), sp = Math.sin(ph);
      const nx = gg.u0[0] * cp - gg.u0[1] * sp, nz = gg.u0[0] * sp + gg.u0[1] * cp;   // mouth normal at rotation ph
      const w = M.bodyToWorld(s1, t, ph), vz = sgn * nz * 22;
      const tau = (vz + Math.sqrt(vz * vz + 2 * TIP_G * Math.max(0, w[1] - rb0))) / TIP_G;
      // the POLLEN leave the mouth outward and land on the TILES in a small pile: the landing points are spread
      // along the floor, and the horizontal exit speed follows from the landing point (no sideways jump at landing)
      const yL = w[0] + sgn * nx * 22 * tau + (i - (nb - 1) / 2) * 2.2, vy = (yL - w[0]) / tau;
      return { s0, s1, t, e0, e1, y0: w[0], z0: w[1], vy, vz, zL: rb0, yL };
    });
    sim.tip = { from, to, t: 0, dur: TIP_SEC, balls: list };
    cache.pk = '';
    recompute(); syncOutputs(); drawChart(); refreshTable();
  }
  function addToCell(shot) {
    const cr = shot.cellRest; if (!cr) return;
    const was = sim.hive.contents.slice();
    const tipped = M.scorePollen(sim.hive, p, cr);
    if (tipped) { sim.flash = { t: sim.t, text: 'HIVE TIP  +' + MANUAL.pointsTip }; startTip(was.concat([cr])); }   // all POLLEN in the CELL, the tipping one too
    syncScore();
  }
  function launchBall(t0, shot) {
    const tr = shot.trace;
    sim.balls.push({ kind: 'flight', shot, t0, dur: tr[tr.length - 1][0] });
  }
  function step(dt) {
    sim.t += dt;
    if (sim.tip) {
      sim.tip.t += dt;
      const f = Math.min(1, sim.tip.t / sim.tip.dur), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      sim.phi = sim.tip.from + e * (sim.tip.to - sim.tip.from);
      if (f >= 1) {
        sim.phi = sim.tip.to;
        for (const b of sim.tip.balls) sim.spill.push({ y: b.yL, z: b.zL });
        if (sim.spill.length > 24) sim.spill.splice(0, sim.spill.length - 24);
        sim.tip = null; recompute(); syncOutputs(); drawChart(); refreshTable();
      }
    } else sim.phi = M.hivePhi(sim.hive.state);
    const mk = M.midtakeKin(p), tipping = !!sim.tip;
    // Midtake feed: one batch of MANUAL.preload (4) POLLEN per switch-on, then it stops (and the switch clears
    // itself when the last POLLEN of the batch has left the midtake path).
    if (sim.feed && !tipping) {
      if (sim.feedLeft > 0) {
        sim.nextFeed -= dt;
        if (sim.nextFeed <= 0) {
          const startClear = !sim.balls.some((b) => b.kind === 'path' && b.s < 3.0);
          if (startClear) { sim.balls.push({ kind: 'path', s: 0 }); sim.feedLeft--; sim.nextFeed = mk.interval; }
          else sim.nextFeed = Math.max(0.05, mk.interval * 0.5);
        }
      } else if (!sim.balls.some((b) => b.kind === 'path')) { sim.feed = false; syncOutputs(); }
    }
    for (const b of sim.balls) {
      if (b.kind === 'path') { b.s += mk.ballSpeed * dt; if (b.s >= mk.pathLen) { b.s = mk.pathLen; b.kind = 'wait'; } }
    }
    if (p.shooter > 150 && !tipping && sim.t - sim.lastLaunch >= 0.14) {
      const w = sim.balls.find((b) => b.kind === 'wait');
      if (w) { sim.balls.splice(sim.balls.indexOf(w), 1); launchBall(sim.t, cache.shot); sim.lastLaunch = sim.t; }
    }
    for (let i = sim.balls.length - 1; i >= 0; i--) {
      const b = sim.balls[i]; if (b.kind !== 'flight') continue;
      if (sim.t - b.t0 >= b.dur) {
        sim.balls.splice(i, 1);
        if (!tipping && b.shot.zone === 'score') addToCell(b.shot);
      }
    }
    if (sim.balls.length > 24) sim.balls.splice(0, sim.balls.length - 24);
  }

  // ============================ input wiring ============================
  $('fire').onclick = () => { if (sim.preload <= 0 || sim.tip) return; sim.preload--; launchBall(sim.t, cache.shot); sim.lastLaunch = sim.t; syncOutputs(); };
  $('reload').onclick = () => { sim.preload = MANUAL.preload; syncOutputs(); };
  $('feed').onchange = (e) => { sim.feed = e.target.checked; sim.nextFeed = 0; sim.feedLeft = sim.feed ? MANUAL.preload : 0; };
  $('resetHive').onclick = () => {
    resetSim(false);
    cache.pk = ''; recompute(); syncOutputs(); drawChart(); refreshTable();
  };
  $('useRpm').onclick = () => { if (!cache.solve.sweet) return; p.shooter = Math.round(cache.solve.sweet.mid); onParam(); };

  // up-close launcher view: buttons, Esc, arrow keys (flywheel rpm and hood angle change live while it is open)
  $('upClose').onclick = openCloseup;
  $('upCloseB').onclick = openCloseup;
  $('cuClose').onclick = closeCloseup;
  $('cuAuto').onchange = (e) => { cu.auto = e.target.checked; if (!cu.auto) cu.speed = cu.warp; cuSyncSpeed(); };
  $('cuSpeed').oninput = (e) => { cu.auto = false; $('cuAuto').checked = false; cu.speed = cuWarpFromT(+e.target.value); cuSyncSpeed(); };
  window.addEventListener('keydown', (e) => {
    if (!cu.open) return;
    if (e.key === 'Escape') { closeCloseup(); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { p.shooter = clamp(p.shooter + (e.key === 'ArrowUp' ? 100 : -100), 0, 6000); onParam(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setHood(p.hoodAngle + (e.key === 'ArrowRight' ? 1 : -1)); onParam(); e.preventDefault(); }
  });

  // drag the robot on the scene canvas (along the floor, in front of the HIVE)
  let drag = null;
  const worldAt = (e) => { const r = cv.getBoundingClientRect(); return [VY0 + (e.clientX - r.left) / U, VZTOP - (e.clientY - r.top) / U]; };
  const overRobot = (q) => q[0] > p.robotY - CAD.back - 1 && q[0] < p.robotY + CAD.front + 1 && q[1] > -1 && q[1] < 15.5;
  cv.onpointerdown = (e) => { const q = worldAt(e); if (!overRobot(q)) return; drag = { off: q[0] - p.robotY }; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ } cv.style.cursor = 'grabbing'; e.preventDefault(); };
  cv.onpointermove = (e) => {
    const q = worldAt(e);
    if (drag) {
      const ny = clamp(Math.round((q[0] - drag.off) * 20) / 20, LIMITS.min, LIMITS.max);
      if (ny !== p.robotY) { p.robotY = ny; onParam(); }
    } else cv.style.cursor = overRobot(q) ? 'grab' : 'default';
  };
  const endDrag = () => { if (drag) { drag = null; cv.style.cursor = 'grab'; save(); } };
  cv.onpointerup = endDrag; cv.onpointercancel = endDrag;

  // ============================ animation loop ============================
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    step(dt);
    draw();
    drawDetail();
    if (cu.open) { cuStep(dt); cuDraw(); }
    requestAnimationFrame(frame);
  }

  // ============================ boot ============================
  buildControls(); buildDoc();
  size(); syncOutputs(); drawChart(); drawDetail();
  setTimeout(updateTable, 30);
  new ResizeObserver(size).observe(cv);
  new ResizeObserver(drawDetail).observe(dcv);
  new ResizeObserver(drawChart).observe($('chart'));
  new ResizeObserver(() => { if (cu.open) resizeCu(); }).observe($('closeup'));
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
  window.__biox = { p, sim, cache, step, recompute, syncOutputs, setHood, updateTable, tableRows: () => tableRows, render: () => { draw(); drawDetail(); drawChart(); if (cu.open) { resizeCu(); cuDraw(); } }, openCloseup, closeCloseup, cu };   // QA hook (console / automated checks)
})();
