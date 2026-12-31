// Independent sanity checks for the hood-fix paper (same app model, closed-form and brute-force cross-checks).
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../biobuzz-xray');
const D = require(path.join(ROOT, 'src/data.js'));
const M = require(path.join(ROOT, 'src/model.js'));
const OUT = path.join(__dirname, 'out');
const { MANUAL, CAD, DEFAULTS, D2R, R2D, INCH_M, G0 } = D;
const P = (o = {}) => ({ ...DEFAULTS, ...o });
const SH = CAD.shooter;
const atAngle = (base, a) => { const e = SH.exitAt(a); return { ...base, launchAngle: a, launchForward: e[0], launchHeight: e[1] }; };
const out = {};

// 1. vacuum closed form: drag and lift switched off -> the model trace must be the parabola
{
  const p = P({ Cd: 0, ClK: 0, spin: 0, robotY: 12, launchAngle: 56.3 });
  const rpm = 3000;
  const shot = M.simulateShot(p, 0, rpm);
  const lin = M.launchInfo(p, rpm);
  const T = shot.trace[14][0];                   // release time (end of the launcher arc)
  const y0 = shot.trace[14][1], z0 = shot.trace[14][2];
  let maxErr = 0, n = 0;
  for (const q of shot.trace.slice(15)) {
    const t = q[0] - T; if (t <= 0) continue;
    if (q[1] > 44) break;                        // stop before the HIVE
    const ya = y0 + (lin.vy / INCH_M) * t;
    const za = z0 + (lin.vz / INCH_M) * t - 0.5 * (G0 / INCH_M) * t * t;
    maxErr = Math.max(maxErr, Math.hypot(q[1] - ya, q[2] - za)); n++;
  }
  out.vacuum = { n, maxErrIn: maxErr, apexx: null };
  console.log('vacuum closed-form vs model: points', n, 'max err (in)', maxErr);
}

// 2. fast margin solver vs full trace zone, random shots
{
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let agree = 0, n = 300, scored = 0;
  for (let i = 0; i < n; i++) {
    const a = 40 + 30 * rnd(), y = 7.39 + 37 * rnd(), rpm = Math.round(1500 + 4500 * rnd()), st = rnd() < 0.5 ? 0 : 1;
    const p = atAngle(P({ robotY: y }), a);
    const e = M.evalShot(M.makeCtx(p, st), rpm);
    const s = M.simulateShot(p, st, rpm);
    const fast = e.margin >= 0, full = s.zone === 'score';
    if (fast === full) agree++; if (full) scored++;
  }
  out.traceAgree = { n, agree, scored };
  console.log('evalShot margin>=0 vs simulateShot zone==score: agree', agree, '/', n, 'scored', scored);
}

// 3. brute force old hood: 1 rpm step at the best pose (state 1 and state 0, y = 7.39) and 0.1 in y sweep
{
  const oldPt = SH.exitAt(43.3);
  const oldP = (o = {}) => P({ launchAngle: 43.3, launchForward: oldPt[0], launchHeight: oldPt[1], ...o });
  for (const st of [0, 1]) {
    let best = { margin: -Infinity }, nScore = 0;
    for (let y = 7.39; y <= 12.001; y += 0.1) {
      const c = M.makeCtx(oldP({ robotY: y }), st);
      for (let rpm = 3000; rpm <= 6000; rpm += 1) {
        const e = M.evalShot(c, rpm);
        if (e.margin >= 0) nScore++;
        if (e.margin > best.margin) best = { margin: e.margin, rpm, y, zone: e.zone, crossed: e.crossed };
      }
    }
    out['oldBrute_state' + st] = { nScore, best };
    console.log('old hood brute state', st, 'scores', nScore, 'best', JSON.stringify(best));
  }
}

// 4. new hood: independent brute force of the 12 in window with 1 rpm step (state 0)
{
  const p = P({ robotY: 12 });
  const c = M.makeCtx(p, 0);
  let lo = null, hi = null, nScore = 0;
  for (let rpm = 0; rpm <= 6000; rpm += 1) { const e = M.evalShot(c, rpm); if (e.margin >= 0) { nScore++; if (lo === null) lo = rpm; hi = rpm; } }
  out.newBrute12 = { nScore, lo, hi };
  console.log('new hood 12 in state 0 brute 1 rpm:', lo, '..', hi, 'n', nScore);
}

fs.writeFileSync(path.join(OUT, 'checks.json'), JSON.stringify(out, null, 1));
console.log('checks done');
