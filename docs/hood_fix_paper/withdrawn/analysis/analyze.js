// Hood-fix paper: physics checks with the real app model (biobuzz-xray/src/model.js).
// Run: node docs/hood_fix_paper/analysis/analyze.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../biobuzz-xray');
const D = require(path.join(ROOT, 'src/data.js'));
const M = require(path.join(ROOT, 'src/model.js'));
const { MANUAL, CAD, DEFAULTS, R2D, INCH_M } = D;
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const P = (over = {}) => ({ ...DEFAULTS, ...over });
const SH = CAD.shooter;
const R = MANUAL.pollenDia / 2;
const LIM = M.robotLimits();
const OLD_ANGLE = 43.3;
const NEW_ANGLE = SH.exitAngle;
const oldPt = SH.exitAt(OLD_ANGLE);
const newPt = SH.exit;
const atAngle = (base, a) => { const e = SH.exitAt(a); return { ...base, launchAngle: a, launchForward: e[0], launchHeight: e[1] }; };
const OLD = (over = {}) => P({ launchAngle: OLD_ANGLE, launchForward: oldPt[0], launchHeight: oldPt[1], ...over });
const NEW = (over = {}) => P({ ...over });
const save = (name, obj) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(obj));
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// ---------- 1. geometry ----------
const geom = {
  shaft: { F: SH.flywheelPos[0], z: SH.flywheelPos[1] },
  ballCentreRadius: SH.ballR,
  railR: SH.railR, hoodR: SH.hoodR, drumR: SH.drumR,
  railStartDeg: SH.hoodFromDeg,
  oldLipDeg: -46.7, newLipDeg: SH.lipDeg,
  oldLaunchAngle: OLD_ANGLE, newLaunchAngle: NEW_ANGLE,
  oldRelease: { F: oldPt[0], z: oldPt[1] },
  newRelease: { F: newPt[0], z: newPt[1] },
  releaseShift: { dF: newPt[0] - oldPt[0], dz: newPt[1] - oldPt[1] },
  railArcOldDeg: -46.7 - SH.hoodFromDeg,
  railArcNewDeg: SH.lipDeg - SH.hoodFromDeg,
  railEndArcMm: 13.0 * Math.PI / 180 * SH.railR * 25.4,     // 13 deg gap at the rail radius
  hoodLipArcMm: 13.0 * Math.PI / 180 * SH.hoodR * 25.4,     // 13 deg at the hood arc radius
  lipShiftMm: Math.hypot(newPt[0] - oldPt[0], newPt[1] - oldPt[1]) * 25.4,
  railVolumeNew_mm3: 10573.4,                                // OCCT volume of the new guide solids
  sweepDeg: 26.3, cutDeg: -60,
  railEndRetractedMm: null,
};
save('geom.json', geom);
log('geom', JSON.stringify(geom));

// ---------- 2. geometric bound (vacuum straight line to the nearest passable mouth point) ----------
function target(state) {
  const op = M.opening(state, R);
  return { pt: [op.A[0] + op.sMin * op.t[0], op.A[1] + op.sMin * op.t[1]], A: op.A, B: op.B, n: op.n };
}
function needDeg(base, state) {
  const tp = target(state).pt;
  return Math.atan2(tp[1] - base.launchHeight, tp[0] - (LIM.min + base.launchForward)) * R2D;
}
// lowest point of the passable ball-centre window on the mouth face (in the state's own t direction)
function windowPoint(state) {
  const op = M.opening(state, R);
  const g = M.hiveGeometry();
  const sMax = MANUAL.openH - R / M.ROOF_SIN;
  const s = state === 0 ? op.sMin : sMax;   // state 1: t points down, so sMax is the lowest point
  return [op.A[0] + s * op.t[0], op.A[1] + s * op.t[1]];
}
const bounds = {
  robotLimits: LIM,
  sMin: R, sMax: MANUAL.openH - R / M.ROOF_SIN,
  target: { state0: target(0).pt, state1: target(1).pt },
  lowestWindowPoint: { state0: windowPoint(0), state1: windowPoint(1) },
  needDegOld_state0: needDeg(OLD(), 0), needDegOld_state1: needDeg(OLD(), 1),
  needDegNew_state0: needDeg(NEW(), 0), needDegNew_state1: needDeg(NEW(), 1),
  losOld_state1lowest: (() => { const q = windowPoint(1); return Math.atan2(q[1] - OLD().launchHeight, q[0] - (LIM.min + OLD().launchForward)) * R2D; })(),
  losNew_state1lowest: (() => { const q = windowPoint(1); return Math.atan2(q[1] - NEW().launchHeight, q[0] - (LIM.min + NEW().launchForward)) * R2D; })(),
  targetAtMinRobot_old: { y: LIM.min + OLD().launchForward, z: OLD().launchHeight },
  targetAtMinRobot_new: { y: LIM.min + NEW().launchForward, z: NEW().launchHeight },
};
save('bounds.json', bounds);
log('bounds', JSON.stringify(bounds));

// ---------- 3. dense scan of the OLD hood: any rpm, any allowed position ----------
{
  let best = { margin: -Infinity }, nScore = 0, nCross = 0, nShots = 0, zonesAtBest = {};
  const perY = [];
  for (let st = 0; st <= 1; st++) {
    for (let y = 7.39; y <= 44.42; y += 0.5) {
      const p = OLD({ robotY: y });
      const c = M.makeCtx(p, st);
      let bestY = null, crossed = 0, scored = 0;
      for (let rpm = 0; rpm <= 6000; rpm += 10) {
        const e = M.evalShot(c, rpm);
        nShots++;
        if (e.crossed) { crossed++; nCross++; }
        if (e.margin >= 0) { scored++; nScore++; }
        if (!e.crossed) continue;          // margin is the -9 sentinel for shots that never reach the mouth face
        if (!bestY || e.margin > bestY.margin) bestY = { margin: e.margin, rpm, zone: e.zone, crossed: e.crossed, s: e.s };
        if (!best || e.margin > best.margin) best = { margin: e.margin, rpm, zone: e.zone, crossed: e.crossed, s: e.s, y, state: st };
      }
      perY.push({ state: st, y: r4(y), best: bestY, crossed, scored });
    }
  }
  save('oldscan.json', { nShots, nCross, nScore, best, perY });
  log('oldScan best', JSON.stringify(best), 'crossed', nCross, 'scored', nScore, 'of', nShots);
}

// ---------- 4. angle map: which (angle, robotY) can score with any rpm in 0..6000 ----------
{
  const rows = [];
  const states = [0, 1];
  for (const st of states) {
    for (let a = 40; a <= 70.001; a += 0.5) {
      for (let y = 7.39; y <= 44.42; y += 0.5) {
        const s = M.solveWindow(atAngle(P({ robotY: y }), a), st, { step: 40 });
        rows.push([r4(a), r4(y), st, s.windows.length ? 1 : 0, s.sweet ? s.sweet.lo : null, s.sweet ? s.sweet.hi : null, s.sweet ? s.sweet.margin : null]);
      }
      if (Math.abs(a - Math.round(a)) < 1e-9) log('map', st, a);
    }
  }
  save('map.json', rows);
  log('map done', rows.length);
}

// ---------- 5. fine scan around the minimum scoring angle of each HIVE state ----------
{
  const rows = [];
  const ranges = { 0: [48.0, 51.0, 11.0], 1: [43.4, 46.6, 9.5] };
  for (const st of [0, 1]) {
    const [a0, a1, y1] = ranges[st];
    for (let a = a0; a <= a1 + 1e-9; a += 0.05) {
      for (let y = 7.39; y <= y1 + 1e-9; y += 0.1) {
        const s = M.solveWindow(atAngle(P({ robotY: y }), a), st, { step: 25 });
        rows.push([r4(a), r4(y), st, s.windows.length ? 1 : 0, s.sweet ? s.sweet.lo : null, s.sweet ? s.sweet.hi : null]);
      }
    }
  }
  save('finemap.json', rows);
  const summary = {};
  for (const st of [0, 1]) {
    let minA = null, minAat = null, maxA_none = null;
    for (const r of rows) {
      if (r[2] !== st) continue;
      if (r[3] && (minA === null || r[0] < minA)) { minA = r[0]; minAat = r; }
      if (!r[3] && (maxA_none === null || r[0] > maxA_none)) maxA_none = r[0];
    }
    summary[st] = { minA, minAat, maxA_none };
  }
  save('finemap_summary.json', summary);
  log('fine map done', rows.length, JSON.stringify(summary));
}

// ---------- 6. windows for the fixed hood at selected poses ----------
{
  const rows = [];
  for (const st of [0, 1]) {
    for (const y of [7.39, 8, 10, 12, 14, 15, 16, 17, 18, 20, 25, 30, 40, 44.41]) {
      const p = NEW({ robotY: y });
      const s = M.solveWindow(p, st, { step: 10 });
      rows.push({ state: st, y, windows: s.windows, sweet: s.sweet, maxExit: s.maxExit });
      if (y === 12 || y === 10 || y === 7.39) log('win', st, y, JSON.stringify(s.windows), JSON.stringify(s.sweet));
    }
  }
  save('windows.json', rows);
  // score range on a 0.25 in grid (both states)
  const range = {};
  for (const st of [0, 1]) {
    let lo = null, hi = null; const okYs = [];
    for (let y = 7.39; y <= 44.42; y += 0.25) {
      const s = M.solveWindow(NEW({ robotY: y }), st, { step: 50 });
      if (s.sweet) { okYs.push(r4(y)); if (lo === null) lo = r4(y); hi = r4(y); }
    }
    range[st] = { lo, hi, n: okYs.length, ys: okYs };
  }
  save('range.json', range);
  log('score range', JSON.stringify({ s0: [range[0].lo, range[0].hi], s1: [range[1].lo, range[1].hi] }));
  // 43.3 the same grid for reference
  const oldRange = {};
  for (const st of [0, 1]) {
    let n = 0; for (let y = 7.39; y <= 44.42; y += 0.25) if (M.solveWindow(OLD({ robotY: y }), st, { step: 50 }).sweet) n++;
    oldRange[st] = { n };
  }
  save('range_old.json', oldRange);
  log('old range', JSON.stringify(oldRange));
}

// ---------- 7. Monte Carlo robustness ----------
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(rnd) { let u = 0, v = 0; while (u === 0) u = rnd(); while (v === 0) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const NC = (x, a, b) => Math.max(a, Math.min(b, x));
{
  const rnd = mulberry32(20261230);
  const N = 600;
  const draws = [];
  for (let i = 0; i < N; i++) {
    draws.push({
      grip: NC(0.60 + 0.04 * gauss(rnd), 0.45, 0.78),
      spin: -0.67 + 0.07 * gauss(rnd),
      ballMass: NC(0.070 + 0.008 * gauss(rnd), 0.05, 0.10),
      ballDia: NC(2.8 + 0.03 * gauss(rnd), 2.6, 3.0),
      Cd: NC(0.50 + 0.06 * gauss(rnd), 0.30, 0.80),
      ClK: NC(1.0 + 0.10 * gauss(rnd), 0.5, 1.5),
      angJit: 0.30 * gauss(rnd),
    });
  }
  const res = { N, old: {}, new: {} };
  // OLD: any rpm at y = 7.39, 10, 12, 20, both states
  {
    let anyScore = 0, anyDraw = 0, bestAll = -Infinity;
    const per = {};
    const hits = [];
    for (const y of [7.39, 10, 12, 20]) per[y] = { scored: 0, bestMargin: -Infinity };
    for (let di = 0; di < draws.length; di++) {
      const d = draws[di];
      let drawHit = false;
      for (const st of [0, 1]) for (const y of [7.39, 10, 12, 20]) {
        const p = OLD({ robotY: y, grip: d.grip, spin: d.spin, ballMass: d.ballMass, ballDia: d.ballDia, Cd: d.Cd, ClK: d.ClK, launchAngle: OLD_ANGLE + d.angJit });
        const c = M.makeCtx(p, st);
        let hit = false, bm = -9, hitRpm = null, hitMargin = null;
        for (let rpm = 200; rpm <= 6000; rpm += 15) { const e = M.evalShot(c, rpm); if (e.margin > bm) bm = e.margin; if (e.margin >= 0) { hit = true; hitRpm = rpm; hitMargin = e.margin; break; } }
        if (bm > per[y].bestMargin) per[y].bestMargin = bm;
        if (bm > bestAll) bestAll = bm;
        if (hit) {
          per[y].scored++; anyScore++; drawHit = true;
          hits.push({ draw: di, state: st, y, rpm: hitRpm, margin: hitMargin, angle: OLD_ANGLE + d.angJit, grip: d.grip, spin: d.spin, ballMass: d.ballMass, ballDia: d.ballDia, Cd: d.Cd, ClK: d.ClK });
        }
      }
      if (drawHit) anyDraw++;
    }
    res.old = { anyScore, anyDraw, drawsHitPct: 100 * anyDraw / N, bestMargin: bestAll, per, hits };
    log('MC old', JSON.stringify(res.old));
  }
  // NEW: window exists at y = 7.39, 10, 12, 15, 18 (both states) + score at fixed 4000 rpm, y=12 state 0
  {
    const per = {};
    for (const y of [7.39, 10, 12, 15, 18]) per[y] = { scored: 0, lo: [], hi: [] };
    let fixed4000 = 0, fixedY12st0 = 0, anyAt12 = 0;
    for (const d of draws) {
      for (const st of [0, 1]) for (const y of [7.39, 10, 12, 15, 18]) {
        const p = NEW({ robotY: y, grip: d.grip, spin: d.spin, ballMass: d.ballMass, ballDia: d.ballDia, Cd: d.Cd, ClK: d.ClK, launchAngle: NEW_ANGLE + d.angJit });
        const c = M.makeCtx(p, st);
        let lo = null, hi = null;
        for (let rpm = 1000; rpm <= 6000; rpm += 15) { const e = M.evalShot(c, rpm); if (e.margin >= 0) { if (lo === null) lo = rpm; hi = rpm; } }
        if (lo !== null) { per[y].scored++; if (st === 0) { per[y].lo.push(lo); per[y].hi.push(hi); } }
        if (y === 12 && st === 0) {
          if (lo !== null) anyAt12++;
          if (M.evalShot(c, 4000).margin >= 0) fixed4000++;
        }
      }
    }
    for (const y of Object.keys(per)) { const a = per[y].lo.slice().sort((x, z) => x - z), b = per[y].hi.slice().sort((x, z) => x - z); per[y].loMed = a.length ? a[Math.floor(a.length / 2)] : null; per[y].hiMed = b.length ? b[Math.floor(b.length / 2)] : null; delete per[y].lo; delete per[y].hi; }
    res.new = { per, anyAt12Pct: 100 * anyAt12 / N, fixed4000Pct: 100 * fixed4000 / N };
    log('MC new', JSON.stringify(res.new));
  }
  save('robust.json', res);
}

// ---------- 8. ML dataset (shot simulations) ----------
{
  const rnd = mulberry32(777);
  const N = 30000;
  const rows = [];
  for (let i = 0; i < N; i++) {
    const a = 40 + 30 * rnd();
    const y = LIM.min + (LIM.max - LIM.min) * rnd();
    const u = rnd();
    const rpm = u < 0.75 ? 1500 + 4500 * rnd() : 6000 * rnd();
    const st = rnd() < 0.5 ? 0 : 1;
    const p = atAngle(P({ robotY: y }), a);
    const e = M.evalShot(M.makeCtx(p, st), rpm);
    rows.push([r4(a), r4(y), Math.round(rpm), st, e.margin >= 0 ? 1 : 0, r4(e.margin), e.zone, r4(e.cross ? e.cross.speed : 0)]);
  }
  const txt = 'angle,y,rpm,state,score,margin,zone,speed_in_s\n' + rows.map((r) => r.join(',')).join('\n') + '\n';
  fs.writeFileSync(path.join(OUT, 'ml.csv'), txt);
  log('ml dataset', N, 'score rate', rows.filter((r) => r[4]).length / N);
}

// ---------- 9. trajectories for figures ----------
{
  const tr = {};
  // old hood at y=12, state 0: best-margin rpm and a few rpms
  {
    const p = OLD({ robotY: 12 }); const c = M.makeCtx(p, 0);
    let best = { margin: -9 }, bestRpm = 6000;
    for (let rpm = 200; rpm <= 6000; rpm += 5) { const e = M.evalShot(c, rpm); if (e.margin > best.margin) { best = e; bestRpm = rpm; } }
    if (!best.crossed) { best = M.evalShot(c, 6000); bestRpm = 6000; }
    const shots = [];
    for (let rpm = 1000; rpm <= 6000; rpm += 100) { const s = M.simulateShot(p, 0, rpm); shots.push({ rpm, zone: s.zone, margin: s.margin, apex: s.apex, landed: s.landed, trace: s.trace }); }
    const sb = M.simulateShot(p, 0, bestRpm);
    tr.old12 = { bestRpm, best: { margin: best.margin, zone: best.zone }, shots, bestShot: { rpm: bestRpm, zone: sb.zone, margin: sb.margin, trace: sb.trace, landed: sb.landed } };
    log('old12 best', bestRpm, best.zone, best.margin);
  }
  // new hood at y=12: sweet window trajectories
  {
    const p = NEW({ robotY: 12 }); const s = M.solveWindow(p, 0, { step: 10 });
    const shots = [];
    const lo = Math.floor((s.sweet.lo - 300) / 100) * 100, hi = Math.ceil((s.sweet.hi + 300) / 100) * 100;
    for (let rpm = lo; rpm <= hi; rpm += 50) { const q = M.simulateShot(p, 0, rpm); shots.push({ rpm, zone: q.zone, margin: q.margin, trace: q.trace.slice(0, 4000), cellRest: q.cellRest, landed: q.landed, hit: q.hit, apex: q.apex }); }
    const mid = M.simulateShot(p, 0, s.sweet.mid);
    tr.new12 = { window: s.windows, sweet: s.sweet, shots, sweetShot: { rpm: s.sweet.mid, zone: mid.zone, margin: mid.margin, trace: mid.trace, cellRest: mid.cellRest, cross: mid.cross } };
    log('new12 window', JSON.stringify(s.windows), 'sweet', JSON.stringify(s.sweet));
  }
  // new hood at y=10, 15, 7.39 sweet
  for (const y of [7.39, 10, 15, 16]) {
    const p = NEW({ robotY: y }); const s = M.solveWindow(p, 0, { step: 10 });
    if (s.sweet) { const q = M.simulateShot(p, 0, s.sweet.mid); tr['new' + String(y).replace('.', '_')] = { window: s.windows, sweet: s.sweet, trace: q.trace, cellRest: q.cellRest, cross: q.cross }; log('new', y, JSON.stringify(s.windows), JSON.stringify(s.sweet)); }
    else log('new', y, 'no window');
  }
  // old hood: the closest miss (state 1 at the wall, 6000 rpm) and a distance sweep at state 0
  for (const [y, st] of [[7.39, 1], [7.39, 0], [12, 0], [20, 0]]) {
    const p = OLD({ robotY: y }); const c = M.makeCtx(p, st);
    let best = { margin: -9 }, bestRpm = 6000; for (let rpm = 500; rpm <= 6000; rpm += 25) { const e = M.evalShot(c, rpm); if (e.margin > best.margin) { best = e; bestRpm = rpm; } }
    const key = 'old' + String(y).replace('.', '_') + '_s' + st;
    tr[key] = { bestRpm, best: { margin: best.margin, zone: best.zone, crossed: best.crossed, rpm: bestRpm } };
    log('old', y, 'state', st, 'best', bestRpm, best.zone, best.margin, 'crossed', best.crossed);
    if (y === 7.39 && st === 1) {
      const q = M.simulateShot(p, st, bestRpm); tr[key].trace = q.trace; tr[key].landed = q.landed; tr[key].hit = q.hit;
      const shots = [];
      for (let rpm = 1500; rpm <= 6000; rpm += 100) { const s2 = M.simulateShot(p, st, rpm); shots.push({ rpm, zone: s2.zone, margin: s2.margin, trace: s2.trace, landed: s2.landed, hit: s2.hit }); }
      tr[key].shots = shots;
    }
  }
  // geometry for the launcher close-up
  tr.launcher = {
    shaft: SH.flywheelPos, rBall: SH.ballR, rRail: SH.railR, rHood: SH.hoodR, rDrum: SH.drumR,
    railStartDeg: SH.hoodFromDeg, oldEndDeg: -46.7, newEndDeg: SH.lipDeg, cutDeg: -60,
    oldRelease: oldPt, newRelease: newPt,
  };
  save('traj.json', tr);
}

log('ALL DONE');
