// BIOBUZZ X-Ray Shooter Lab — geometry and physics model (pure, testable in Node and the browser).
// Field frame: y = distance from the audience wall (in), z = height above the TILES (in). Ball: metres internally.
//
// HIVE side view (derived from manual 9.6.2, Fig 9-9 / 9-10 / 9-11 and the field CAD top view):
//   The HIVE body rotates about the pivot (y = 72, z = 43.95). Body axes: u0 = opening normal (up + toward the
//   audience), t0 = along the opening face from the flat edge to the ridge. CELL A sits at s > 0 (audience side),
//   CELL B at s < 0. The mouth is the pentagon face at s = +/-rOuter (20 wide x 14 tall, shoulder 7.61, ridge at 14).
//   Each CELL's pocket is a pentagon prism of depth 12.04 in.
//   Stable states: the beam of two CELLS rests at +alpha (state 0, audience-side CELL A up) or -alpha (state 1,
//   far-side CELL B up) from horizontal, so a TIP is a 2*alpha rock over the pivot (0.92 rad, 52.85 deg). Manual
//   Fig 9-10 gives a 30 deg rest tilt (60 deg between the states, field CAD tipDeg 60); the model takes alpha from
//   the manual heights 53.5 / 65.6 in.  In state 1 the up CELL B mouth is the state-0 CELL A mouth mirrored across
//   the vertical line through the pivot (y = 72): same heights, 31.1 in to the far side; the mouths do not share a place.
//   A TIP lowers the full CELL on its own side and brings the other CELL up at the other end of the pivot, with its
//   mouth facing the far side (+y): the two stable states do NOT share an opening place.
const BIO_MODEL = ((D) => {
  const { INCH_M, D2R, R2D, MANUAL, CAD } = D;

  // ---------------- HIVE geometry ----------------
  const ROOF_SIN = (MANUAL.openW / 2) / Math.hypot(MANUAL.openW / 2, MANUAL.openH - MANUAL.shoulder);

  let _g = null;
  function hiveGeometry() {
    if (_g) return _g;
    const rOuter = MANUAL.gap / 2 + MANUAL.cellDepth;            // 21.46 in: pivot to the mouth face (Fig 9-9)
    const rInner = MANUAL.gap / 2;                               // 9.42 in: pivot to the back wall of a CELL
    const sinA = (MANUAL.openBottom - MANUAL.pivotZ) / rOuter;   // mouth bottom edge at 53.5 in (Fig 9-10)
    const alpha = Math.asin(sinA), cosA = Math.cos(alpha);
    const u0 = [-cosA, sinA];                                    // opening normal: up and toward the audience
    const t0 = [sinA, cosA];                                     // flat edge -> ridge of the mouth pentagon
    const flat = [MANUAL.pivotY + rOuter * u0[0], MANUAL.pivotZ + rOuter * u0[1]];
    const peak = [flat[0] + MANUAL.openH * t0[0], flat[1] + MANUAL.openH * t0[1]];
    const hMax = MANUAL.openH - (MANUAL.pollenDia / 2) / ROOF_SIN;   // ball-centre ceiling under the gable (at x = 0)
    _g = {
      rOuter, rInner, sinA, cosA,       alphaRad: alpha, alphaDeg: alpha * R2D, phiTip: 2 * alpha, u0, t0, flat, peak, roofSin: ROOF_SIN, hMax,
      gap: MANUAL.gap, cellDepth: MANUAL.cellDepth, span: MANUAL.hiveSpan, openW: MANUAL.openW, openH: MANUAL.openH,
    };
    return _g;
  }

  // Body rotation of the HIVE in stable state 0 (audience-side CELL A up) and state 1 (far-side CELL B up): the
  // tip is a rock of 2*alpha about the pivot.  State 1 is the state-0 body rotated by 2*alpha: the up CELL B mouth
  // is the state-0 CELL A mouth mirrored across the vertical line through the pivot (same heights, far side).
  function hivePhi(state) { return state === 0 ? 0 : hiveGeometry().phiTip; }
  // Scoring mouth in side view for stable state 0 (audience-side CELL A up) or 1 (far-side CELL B up).
  // A = flat-edge corner (BOTTOM of the mouth), B = ridge corner (TOP of the mouth), t runs from A to B,
  // n = outward normal of the mouth face. State 1: the same mouth at the far side, facing up and toward +y.
  function opening(state, R) {
    const g = hiveGeometry();
    const t = state === 0 ? g.t0 : [-g.t0[0], g.t0[1]];
    const n = state === 0 ? g.u0 : [-g.u0[0], g.u0[1]];
    const A = state === 0 ? g.flat : [2 * MANUAL.pivotY - g.flat[0], g.flat[1]];
    const B = [A[0] + MANUAL.openH * t[0], A[1] + MANUAL.openH * t[1]];
    return { state, A, B, n, t, sMin: R, sMax: MANUAL.openH - R / g.roofSin, depth: MANUAL.cellDepth, R };
  }

  // State 1 (far-side CELL B up): the mouth faces up and away from the audience.  A POLLEN that comes from the
  // audience side reaches the mouth face from above and falls along it (its centre never gets more than one radius
  // in front of the face), so it passes cleanly only if its descent at the mouth plane is steep enough.  With
  // beta = theta + alpha - 90 deg (theta = descent below horizontal at the mouth plane) the cut circle fits the
  // opening for one centre height h0 iff  2R/sqrt(1+sin^2 beta) <= h0 <= openH - R*sqrt(S^2+sin^2 beta)/(S sin beta).
  // farSideNeedDeg() returns the limit theta* (degrees): a clean drop into the far-side mouth needs theta >= theta*.
  // FAR_DROP_DEG: the descent the Launch Ramp (75.0 deg) gives at the far-side mouth plane: model scan over robot
  // positions 7.39 .. 37.5 in and 0 .. 6000 rpm, crossings within 2 in of the far-side mouth: 64.2 .. 69.2 deg.
  const FAR_DROP_DEG = [64, 69];
  function farSideNeedDeg() {
    const R = MANUAL.pollenDia / 2, S = ROOF_SIN, g = hiveGeometry();
    const f = (b) => 2 * R / Math.sqrt(1 + b * b) + R * Math.sqrt(S * S + b * b) / (b * S) - MANUAL.openH;   // b = sin(beta)
    let lo = 1e-6, hi = 1;
    for (let i = 0; i < 80; i++) { const m = 0.5 * (lo + hi); if (f(m) > 0) lo = m; else hi = m; }
    return 90 - g.alphaDeg + Math.asin(hi) * R2D;
  }

  function rot2(x, z, phi) { const c = Math.cos(phi), s = Math.sin(phi); return [x * c - z * s, x * s + z * c]; }
  function bodyToWorld(s, t, phi) {
    const g = hiveGeometry(), r = rot2(s * g.u0[0] + t * g.t0[0], s * g.u0[1] + t * g.t0[1], phi);
    return [MANUAL.pivotY + r[0], MANUAL.pivotZ + r[1]];
  }
  function worldToBody(y, z, phi) {
    const g = hiveGeometry(), r = rot2(y - MANUAL.pivotY, z - MANUAL.pivotZ, -phi);
    return [r[0] * g.u0[0] + r[1] * g.u0[1], r[0] * g.t0[0] + r[1] * g.t0[1]];
  }
  // Which CELL faces up at HIVE body rotation phi: +1 = audience-side CELL A (+s), -1 = far-side CELL B (-s).
  // The open CELL is the one whose mouth normal (CELL A: +u0, CELL B: -u0) points up, so the two switch halfway
  // through a tip: when the mouth normal passes horizontal (the mouth faces straight ahead, phi = alpha). Same as
  // the state at rest (0 and phiTip).
  function upCell(phi) { const g = hiveGeometry(); return (g.u0[0] * Math.sin(phi) + g.u0[1] * Math.cos(phi)) > 0 ? 1 : -1; }
  // Both CELLS at a HIVE body rotation phi (0 = stable state 0, phiTip = stable state 1).
  function hiveCells(phi) {
    const g = hiveGeometry(), rO = g.rOuter, rI = g.rInner, H = MANUAL.openH;
    const mk = (id, sign) => {
      const sO = sign * rO, sI = sign * rI;
      const P = (s, t) => bodyToWorld(s, t, phi);
      return { id, sign, sOpen: sO, sIn: sI, corners: [P(sO, 0), P(sO, H), P(sI, H), P(sI, 0)], open: [P(sO, 0), P(sO, H)], shoulder: P(sO, MANUAL.shoulder) };
    };
    return { A: mk('A', 1), B: mk('B', -1), u: rot2(g.u0[0], g.u0[1], phi), t: rot2(g.t0[0], g.t0[1], phi) };
  }

  // Robot horizontal travel limits on the field (shooting from the audience side of the HIVE frame).
  function robotLimits() {
    return { min: MANUAL.wall + CAD.back, max: MANUAL.frameBaseY0 - CAD.front };
  }

  // ---------------- launch model ----------------
  // Flywheel (drum) rim speed v_fw = omega * R_drum; ball exit speed v0 = grip * v_fw (foam ball slip).
  // p.spin is signed: negative = topspin (the hooded drum drives the POLLEN on its shaft side), positive = backspin.
  function launchInfo(p, rpm) {
    const Rfw = (p.flywheelDia / 2) * INCH_M;
    const vfw = (2 * Math.PI / 60) * rpm * Rfw;       // m/s
    const v0 = p.grip * vfw;                          // m/s
    const rB = (p.ballDia / 2) * INCH_M;
    const spin = p.spin * v0 / rB;                    // rad/s, + backspin / - topspin
    const th = p.launchAngle * D2R;
    return {
      vfw, v0, spin, th,
      y0: (p.robotY + p.launchForward) * INCH_M, z0: p.launchHeight * INCH_M,
      vy: v0 * Math.cos(th), vz: v0 * Math.sin(th),
    };
  }
  function rpmForExitSpeed(p, v0) {
    return v0 / (p.grip * (2 * Math.PI / 60) * ((p.flywheelDia / 2) * INCH_M));
  }

  function makeCtx(p, state) {
    const R = p.ballDia / 2;                            // in
    const op = opening(state, R);
    const r = R * INCH_M;                               // m
    const q = 0.5 * p.rho * Math.PI * r * r / p.ballMass;
    const th = p.launchAngle * D2R;
    const Rfw = (p.flywheelDia / 2) * INCH_M;
    return {
      p, state, op, R, r, q, th,
      v0PerRpm: p.grip * (2 * Math.PI / 60) * Rfw,      // m/s per rpm
      spinPerV0: p.spin / r,                            // rad/s per (m/s), signed
      y0: (p.robotY + p.launchForward) * INCH_M,
      z0: p.launchHeight * INCH_M,
      Ax: op.A[0] * INCH_M, Az: op.A[1] * INCH_M,
      nx: op.n[0], nz: op.n[1], tx: op.t[0], tz: op.t[1],
      g: p.gravity, Cd: p.Cd, ClK: p.ClK, ClMax: p.ClMax,
      cos: Math.cos(th), sin: Math.sin(th),
    };
  }

  function accel(c, vy, vz, spin, out) {
    const v = Math.sqrt(vy * vy + vz * vz);
    if (v < 1e-9) { out[0] = 0; out[1] = -c.g; return; }
    const cl = Math.max(-c.ClMax, Math.min(c.ClMax, c.ClK * c.r * spin / v));
    const fd = c.q * c.Cd * v, fm = c.q * cl * v;
    out[0] = -fd * vy - fm * vz;
    out[1] = -fd * vz + fm * vy - c.g;
  }

  // ---------------- inside-CELL motion (trace only) ----------------
  // The ball passed cleanly through the mouth (δ <= -R). Continue in raw body coordinates of the up CELL:
  //   CELL A (state 0): s in [rInner + R, rOuter], t in [R, hMax]   (s grows toward the mouth)
  //   CELL B (state 1): s in [-rOuter, -(rInner + R)], t in [R, hMax]
  // Body-frame gravity pulls toward the back wall of the up CELL (state 0: -s, state 1: +s) and toward its floor
  // (t = 0), so POLLEN settle in the pocket at the back-bottom corner.
  function inCellFrom(c, st) {
    const g = hiveGeometry(), R = c.R, Hmax = MANUAL.openH - R / ROOF_SIN;
    const state = c.state, phi = hivePhi(state);
    const pr = rot2(st.y - MANUAL.pivotY * INCH_M, st.z - MANUAL.pivotZ * INCH_M, -phi);
    const vr = rot2(st.vy, st.vz, -phi);
    let s = (pr[0] * g.u0[0] + pr[1] * g.u0[1]) / INCH_M;     // raw body s (in)
    let h = (pr[0] * g.t0[0] + pr[1] * g.t0[1]) / INCH_M;
    let vs = (vr[0] * g.u0[0] + vr[1] * g.u0[1]) / INCH_M;    // in/s
    let vh = (vr[0] * g.t0[0] + vr[1] * g.t0[1]) / INCH_M;
    const lo = state === 0 ? g.rInner + R : -g.rOuter;
    const hi = state === 0 ? g.rOuter : -(g.rInner + R);
    // body-frame gravity: toward the back wall of the up CELL (s = -sign or +sign: state 0 pulls toward -s, state 1
    // toward +s) and toward the floor (t = 0), same as the world gravity under the body rotation hivePhi(state)
    const gs = (state === 0 ? -1 : 1) * c.g * Math.sin(g.alphaRad) / INCH_M, gh = -c.g * Math.cos(g.alphaRad) / INCH_M; // in/s^2
    const e = 0.42, mu = 0.86, dt = 0.0005;
    const out = [];
    let ts = 0, n = 0, settled = false;
    const t0 = st.t;
    while (ts < 1.8) {
      vs += gs * dt; vh += gh * dt;
      s += vs * dt; h += vh * dt;
      ts += dt; n++;
      let onFloor = false;
      if (h <= R) { h = R; if (vh < -0.6) { vh = -e * vh; vs *= mu; } else { vh = 0; onFloor = true; } }
      else if (h >= Hmax) { h = Hmax; if (vh > 0.6) { vh = -e * vh; vs *= mu; } else vh = 0; }
      if (s < lo) { s = lo; if (vs < -0.6) { vs = -e * vs; vh *= mu; } else vs = 0; }
      else if (s > hi) { s = hi; if (vs > 0.6) { vs = -e * vs; vh *= mu; } else vs = 0; }
      if (onFloor && vs !== 0) { vs *= Math.max(0, 1 - 1.2 * dt); if (Math.abs(vs) < 0.12) vs = 0; }
      if (n % 12 === 0) { const w = bodyToWorld(s, h, phi); out.push([+(t0 + ts).toFixed(3), w[0], w[1]]); }
      const atBack = state === 0 ? s <= lo + 0.04 : s >= hi - 0.04;
      if (onFloor && Math.abs(vh) < 0.05 && (vs === 0 || (atBack && Math.abs(vs) < 0.3))) { settled = true; break; }
    }
    // settle in the pocket corner (raw body coords)
    const restS = state === 0 ? lo : hi;
    if (settled) { s = restS; h = R; }
    const w = bodyToWorld(s, h, phi);
    out.push([+(t0 + ts).toFixed(3), w[0], w[1]]);
    return { trace: out, rest: { s, t: h, sgn: state === 0 ? 1 : -1 }, settled, duration: ts };
  }

  // ---------------- miss trace: free flight with HIVE solid contacts ----------------
  // For a non-scoring shot, fly the whole path from the launch point with 1 ms RK4 + drag + Magnus and let the
  // POLLEN rebound off the HIVE solids in the side view (x = 0). Cell coordinates (q, h) are fixed to the HIVE
  // body: q runs along the opening normal from the pivot (rInner .. rOuter), h along the mouth face from the
  // flat edge A (0 .. 14). The up CELL has its mouth open at q = rOuter: its solid parts are the floor (h = 0),
  // the gable roof (ridge at h = 14) and the back wall (q = rInner), plus the lip edge (rOuter, 0) and the
  // ridge edge (rOuter, 14). The down CELL is a closed box, and the pivot has a hub.
  // So a rim hit clanks off the lip or ridge edge where it really touches, a low shot that clears the CELL
  // flies on and lands in front, and a high shot sails over the CELL and lands behind the HIVE.
  function missTrace(c, spin, vy0, vz0) {
    const g = hiveGeometry(), R = c.R, Hh = MANUAL.openH, floor = 0.45 * R * INCH_M, dt = 0.001;
    const rI = g.rInner, rO = g.rOuter, phi = hivePhi(c.state), cp = Math.cos(phi), sp = Math.sin(phi);
    const sig = c.state === 0 ? 1 : -1;                     // q = sig * s, so the up CELL is always q in [rI, rO]
    const ux = g.u0[0], uz = g.u0[1], tx = g.t0[0], tz = g.t0[1], py0 = MANUAL.pivotY, pz0 = MANUAL.pivotZ;
    const hub = 1.2 + R, e = 0.35, kt = 0.8, A = [0, 0];
    let y = c.y0, z = c.z0, vy = vy0, vz = vz0, t = 0, n = 0;
    const tr = [[0, c.y0 / INCH_M, c.z0 / INCH_M]];
    let apex = c.z0 / INCH_M, apexT = 0, hitPt = null;
    const toQH = (yw, zw) => { const dy = yw - py0, dz = zw - pz0, rx = dy * cp + dz * sp, rz = -dy * sp + dz * cp; return [sig * (rx * ux + rz * uz), rx * tx + rz * tz]; };
    const fromQH = (q, h) => { const rx = sig * q * ux + h * tx, rz = sig * q * uz + h * tz; return [py0 + rx * cp - rz * sp, pz0 + rx * sp + rz * cp]; };
    // clearance from a centre (q, h) to the up CELL solid (see above). Inside the mouth band the CELL is a closed
    // pocket: a non-scoring ball that got in clips the floor or roof wall and is turned back out (eject).
    const upClear = (q, h) => {
      if (q > rO) {
        const dq = q - rO;
        if (h < Hh / 2) { const d = Math.hypot(dq, h); return { d, nq: dq / d, nh: h / d }; }           // lip edge (rO, 0)
        const dh = h - Hh, d = Math.hypot(dq, dh); return { d, nq: dq / d, nh: dh / d };               // ridge edge (rO, 14)
      }
      if (q >= rI) {
        if (h < 0) return { d: -h, nq: 0, nh: -1 };                                                    // under the floor
        if (h > Hh) return { d: h - Hh, nq: 0, nh: 1 };                                                // above the roof
        const b = h, tp = Hh - h, bk = q - rI;                                                         // inside the mouth band
        if (bk < b && bk < tp) return { d: bk, nq: 1, nh: 0 };                                         // back wall: push toward the mouth
        return { d: Math.min(b, tp), nq: 1, nh: 0, eject: true };                                      // roof / floor wall: clank out
      }
      return null;                                                                                     // behind the CELL
    };
    // clearance from a centre (q, h) to a closed box q in [q0, q1], h in [0, 14]
    const boxClear = (q0, q1, q, h) => {
      const qc = Math.max(q0, Math.min(q1, q)), hc = Math.max(0, Math.min(Hh, h));
      const dq = q - qc, dh = h - hc, d = Math.hypot(dq, dh);
      if (d > 1e-9) return { d, nq: dq / d, nh: dh / d };
      const cand = [[q - q0, -1, 0], [q1 - q, 1, 0], [h, 0, -1], [Hh - h, 0, 1]];
      const m = cand.reduce((a2, v) => (v[0] < a2[0] ? v : a2));
      return { d: -m[0], nq: m[1], nh: m[2] };
    };
    // push out to clearance R and reflect the normal velocity if the ball moves into the solid
    const hit = (cl) => {
      const qh = toQH(y / INCH_M, z / INCH_M);
      const rx = vy * cp + vz * sp, rz = -vy * sp + vz * cp;
      let vq = sig * (rx * ux + rz * uz), vh = rx * tx + rz * tz;
      if (cl.eject) {
        // the ball got into the mouth, clipped the roof or floor wall of the CELL from inside, and is turned back
        // out: clank at the mouth face, centre placed just outside the face at the same height
        const hc = Math.max(0, Math.min(Hh, qh[1]));
        if (!hitPt) { const w0 = fromQH(rO, hc); hitPt = { y: w0[0], z: w0[1], t }; }
        const w2 = fromQH(rO + R, Math.max(R, Math.min(Hh - R, qh[1])));
        y = w2[0] * INCH_M; z = w2[1] * INCH_M;
        vq = vq < 0 ? -vq * e : vq * kt; vh *= kt;
        const wx = sig * vq * ux + vh * tx, wz = sig * vq * uz + vh * tz;
        vy = wx * cp - wz * sp; vz = wx * sp + wz * cp;
        return;
      }
      if (!hitPt) { const w0 = fromQH(qh[0] - cl.nq * cl.d, qh[1] - cl.nh * cl.d); hitPt = { y: w0[0], z: w0[1], t }; }
      const w2 = fromQH(qh[0] + cl.nq * (R - cl.d), qh[1] + cl.nh * (R - cl.d));
      y = w2[0] * INCH_M; z = w2[1] * INCH_M;
      const vn = vq * cl.nq + vh * cl.nh;
      if (vn < 0) {
        vq = (vq - vn * cl.nq) * kt - vn * e * cl.nq; vh = (vh - vn * cl.nh) * kt - vn * e * cl.nh;
        const wx = sig * vq * ux + vh * tx, wz = sig * vq * uz + vh * tz;
        vy = wx * cp - wz * sp; vz = wx * sp + wz * cp;
      }
    };
    while (t < 5) {
      accel(c, vy, vz, spin, A); const ay1 = A[0], az1 = A[1];
      const v2y = vy + 0.5 * dt * ay1, v2z = vz + 0.5 * dt * az1;
      accel(c, v2y, v2z, spin, A); const ay2 = A[0], az2 = A[1];
      const v3y = vy + 0.5 * dt * ay2, v3z = vz + 0.5 * dt * az2;
      accel(c, v3y, v3z, spin, A); const ay3 = A[0], az3 = A[1];
      const v4y = vy + dt * ay3, v4z = vz + dt * az3;
      accel(c, v4y, v4z, spin, A); const ay4 = A[0], az4 = A[1];
      y += (dt / 6) * (vy + 2 * v2y + 2 * v3y + v4y);
      z += (dt / 6) * (vz + 2 * v2z + 2 * v3z + v4z);
      vy += (dt / 6) * (ay1 + 2 * ay2 + 2 * ay3 + ay4);
      vz += (dt / 6) * (az1 + 2 * az2 + 2 * az3 + az4);
      t += dt; n++;
      // up CELL (open mouth)
      let qh = toQH(y / INCH_M, z / INCH_M), cl = upClear(qh[0], qh[1]) || boxClear(rI, rO, qh[0], qh[1]);
      if (cl.d < R) hit(cl);
      // down CELL (closed box at q in [-rO, -rI])
      qh = toQH(y / INCH_M, z / INCH_M); cl = boxClear(-rO, -rI, qh[0], qh[1]);
      if (cl.d < R) hit(cl);
      // pivot hub
      {
        const dy = y / INCH_M - py0, dz = z / INCH_M - pz0, d = Math.hypot(dy, dz);
        if (d < hub && d > 1e-9) {
          const ny = dy / d, nz = dz / d; y = (py0 + ny * hub) * INCH_M; z = (pz0 + nz * hub) * INCH_M;
          if (!hitPt) hitPt = { y: py0 + ny * 1.2, z: pz0 + nz * 1.2, t };
          const vn = vy * ny + vz * nz;
          if (vn < 0) { vy = (vy - vn * ny) * kt - vn * e * ny; vz = (vz - vn * nz) * kt - vn * e * nz; }
        }
      }
      const zi = z / INCH_M;
      if (zi > apex) { apex = zi; apexT = t; }
      const stopFloor = z <= floor, stopRight = y > 118 * INCH_M, stopWall = y <= (MANUAL.wall + R) * INCH_M;
      if (n % 10 === 0 || stopFloor || stopRight || stopWall) tr.push([+t.toFixed(3), y / INCH_M, zi]);
      if (stopFloor || stopWall) break;               // floor, audience wall
      if (stopRight) {
        // out of the view: the HIVE is behind the ball, so fly on (same RK4) to the true apex height
        while (vz > 0 && t < 5) {
          accel(c, vy, vz, spin, A); const ay1 = A[0], az1 = A[1];
          const v2y = vy + 0.5 * dt * ay1, v2z = vz + 0.5 * dt * az1;
          accel(c, v2y, v2z, spin, A); const ay2 = A[0], az2 = A[1];
          const v3y = vy + 0.5 * dt * ay2, v3z = vz + 0.5 * dt * az2;
          accel(c, v3y, v3z, spin, A); const ay3 = A[0], az3 = A[1];
          const v4y = vy + dt * ay3, v4z = vz + dt * az3;
          accel(c, v4y, v4z, spin, A); const ay4 = A[0], az4 = A[1];
          z += (dt / 6) * (vz + 2 * v2z + 2 * v3z + v4z);
          vz += (dt / 6) * (az1 + 2 * az2 + 2 * az3 + az4);
          vy += (dt / 6) * (ay1 + 2 * ay2 + 2 * ay3 + ay4);
          t += dt;
          if (z / INCH_M > apex) { apex = z / INCH_M; apexT = t; }
        }
        break;
      }
    }
    const e2 = tr[tr.length - 1];
    return { trace: tr, apex, apexT, endY: e2[1], endZ: e2[2], endT: e2[0], hit: hitPt };
  }

  // ---------------- launcher travel (trace only) ----------------
  // The POLLEN arrives at the launcher from the midtake, is driven along the Launch Ramp groove round the flywheel
  // shaft from straight below (-90 deg) to the ramp exit face (-15 deg), and leaves there at 75 deg. Points [t, y, z] in inches.
  function hoodArc(c, rpm) {
    const fw = CAD.shooter.flywheelPos, a = CAD.shooter.ballR;
    const phi0 = CAD.shooter.rampFromDeg * D2R, phi1 = CAD.shooter.rampToDeg * D2R;
    const len = a * (phi1 - phi0);
    const rim = (2 * Math.PI / 60) * rpm * CAD.shooter.drumR;   // in/s, drum rim speed
    const T = +Math.max(0.004, len / Math.max(20, 0.9 * rim)).toFixed(4);
    const n = 14, pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, phi = phi0 + (phi1 - phi0) * k;
      pts.push([+(T * k).toFixed(4), +(c.p.robotY + fw[0] + a * Math.cos(phi)).toFixed(3), +(fw[1] + a * Math.sin(phi)).toFixed(3)]);
    }
    return { pts, T };
  }

  // ---------------- one shot ----------------
  // trace=false: fast margin/zone for the solver (stops when the ball is fully past the mouth face or on the floor).
  // trace=true: 1 ms RK4 + the rest of the flight: in-CELL bounce and pocket rest, rim bounce, or over/short fall.
  function runShot(c, rpm, trace) {
    const R = c.R, Rm = R * INCH_M, floor = 0.45 * Rm, Hh = MANUAL.openH, S = ROOF_SIN;
    const v0 = rpm * c.v0PerRpm;
    let y = c.y0, z = c.z0, vy = v0 * c.cos, vz = v0 * c.sin, t = 0;
    const vy0 = vy, vz0 = vz;
    const spin = c.spinPerV0 * v0;
    const dt = trace ? 0.001 : 0.003;
    const A = [0, 0];
    const tr = trace ? [[0, c.y0 / INCH_M, c.z0 / INCH_M]] : null;
    let dPrev = (y - c.Ax) * c.nx + (z - c.Az) * c.nz;
    let apex = z, apexT = 0, steps = 0, endY = y, endZ = z, endT = 0;
    const maxT = 5;
    // mouth-window trackers (inches)
    let inWin = false, winDone = false, lipHit = false, roofHit = false;
    let cTop = Infinity, cBot = Infinity, gLip = Infinity, gRoof = Infinity, cTopB = Infinity, cBotB = Infinity;
    let crossed = false, cross = null, crossState = null, inside = null, last = null;
    const sample = (yy, zz, dd) => {
      const dm = dd / INCH_M;
      if (Math.abs(dm) > R) return;
      const hh = ((yy - c.Ax) * c.tx + (zz - c.Az) * c.tz) / INCH_M;
      const rho = Math.sqrt(Math.max(0, R * R - dm * dm));
      const top = Hh - hh - rho / S, bot = hh - rho;
      if (top < cTop) cTop = top;
      if (bot < cBot) cBot = bot;
      // real rim contact: the sphere touches the lip edge (flat edge A) or the gable ridge edge of the mouth
      if (hh < 0 ? hh + rho > 0 : hh < rho) lipHit = true;
      if (hh > Hh ? hh - Hh < rho : hh + rho / S > Hh) roofHit = true;
      // signed 3D clearance to the lip edge and to the roof (negative = overlap)
      const gl = Math.hypot(dm, hh) - R, gr = hh < Hh ? S * top : Math.hypot(dm, hh - Hh) - R;
      if (gl < gLip) gLip = gl;
      if (gr < gRoof) gRoof = gr;
    };
    while (t < maxT) {
      const py = y, pz = z, pt = t;
      accel(c, vy, vz, spin, A); const ay1 = A[0], az1 = A[1];
      const v2y = vy + 0.5 * dt * ay1, v2z = vz + 0.5 * dt * az1;
      accel(c, v2y, v2z, spin, A); const ay2 = A[0], az2 = A[1];
      const v3y = vy + 0.5 * dt * ay2, v3z = vz + 0.5 * dt * az2;
      accel(c, v3y, v3z, spin, A); const ay3 = A[0], az3 = A[1];
      const v4y = vy + dt * ay3, v4z = vz + dt * az3;
      accel(c, v4y, v4z, spin, A); const ay4 = A[0], az4 = A[1];
      y += (dt / 6) * (vy + 2 * v2y + 2 * v3y + v4y);
      z += (dt / 6) * (vz + 2 * v2z + 2 * v3z + v4z);
      vy += (dt / 6) * (ay1 + 2 * ay2 + 2 * ay3 + ay4);
      vz += (dt / 6) * (az1 + 2 * az2 + 2 * az3 + az4);
      t += dt; steps++;
      if (z > apex) { apex = z; apexT = t; }
      const dN = (y - c.Ax) * c.nx + (z - c.Az) * c.nz;
      // mouth window: the ball's sphere is cut by the mouth face while |distance| <= R.  The window opens only when
      // the ball comes in from the FRONT side (dPrev > R): a launch point that lies inside the R slab of the plane
      // line (robots 25.9 .. 29.1 in from the wall: the line extended dips to the launcher) is far below the opening
      // and must not start the window; the ball leaves the slab upward and opens the window on its way back down.
      if (!winDone) {
        if (!inWin && dPrev > Rm && dN <= Rm) {
          const f = (dPrev - Rm) / (dPrev - dN);
          sample(py + f * (y - py), pz + f * (z - pz), Rm);
          inWin = true;
        }
        if (inWin && dN <= -Rm) {
          const f = dPrev > -Rm ? (dPrev + Rm) / (dPrev - dN) : 1;
          const iy = py + f * (y - py), iz = pz + f * (z - pz);
          sample(iy, iz, -Rm);
          inside = { y: iy, z: iz, vy, vz, t: pt + f * dt };
          inWin = false; winDone = true;
        } else if (inWin) sample(y, z, dN);
        // a ball that is cut by the mouth face before any front-side window opens (a steep drop onto a mouth that
        // faces away: state 1): keep the true clearances to the lip edge and the gable roof (gl / gr, the same
        // quantities sample() uses for the gap), and the cut-circle clearance to the opening (cBotB / cTopB): circle
        // below the lip or above the ridge = distance to the edge line minus R; centre in the band = hh - rho above
        // the lip, Hh - hh - rho/S under the roof
        if (cTop === Infinity && Math.abs(dN) <= Rm) {
          const dmB = dN / INCH_M, hhB = ((y - c.Ax) * c.tx + (z - c.Az) * c.tz) / INCH_M;
          if (hhB > -R - 0.5 && hhB < Hh + R + 0.5) {
            const rhoB = Math.sqrt(Math.max(0, R * R - dmB * dmB));
            const gl = Math.hypot(dmB, hhB) - R, gr = hhB < Hh ? S * (Hh - hhB) - rhoB : Math.hypot(dmB, hhB - Hh) - R;
            if (gl < gLip) gLip = gl;
            if (gr < gRoof) gRoof = gr;
            const b1 = hhB < 0 ? gl : hhB - rhoB, t1 = hhB > Hh ? gr : Hh - hhB - rhoB / S;
            if (b1 < cBotB) cBotB = b1;
            if (t1 < cTopB) cTopB = t1;
          }
        }
      }
      // centre crossing of the mouth plane
      if (!crossed && dPrev >= 0 && dN < 0) {
        const f = dPrev / (dPrev - dN);
        const cy = py + f * (y - py), cz = pz + f * (z - pz), ct = pt + f * dt;
        const s = ((cy - c.Ax) * c.tx + (cz - c.Az) * c.tz) / INCH_M;
        const sp = Math.sqrt(vy * vy + vz * vz);
        crossState = { y: cy, z: cz, vy, vz, t: ct };
        cross = { y: cy / INCH_M, z: cz / INCH_M, t: ct, s, speed: sp / INCH_M, speedMs: sp, entryDeg: Math.atan2(-vz, vy) * R2D, apex: apex / INCH_M, apexT };
        crossed = true;
      }
      dPrev = dN;
      if (trace && steps % 10 === 0) tr.push([+t.toFixed(3), y / INCH_M, z / INCH_M]);
      if (winDone) break;
      if (z <= floor || y > 108 * INCH_M) break;
    }
    endY = y; endZ = z; endT = t; last = { y, z, vy, vz, t };
    // a centre crossing that never opened a front-side window: a steep drop onto the far-side CELL (state 1) or a shot
    // that fell back across the mouth plane line far from the opening.  The cut-circle samples near the mouth
    // (cTopB / cBotB) judge the pass; the centre must cross inside the opening (flat edge A at s = 0, ridge at s = Hh).
    if (crossed && cTop === Infinity) {
      if (cTopB === Infinity && cBotB === Infinity) {
        // the sphere never comes near the mouth: judge the crossing point on the plane line itself (cannot score)
        const hhX = ((crossState.y - c.Ax) * c.tx + (crossState.z - c.Az) * c.tz) / INCH_M;
        cTop = -9; cBot = -9; gLip = Math.abs(hhX) - R; gRoof = S * (Hh - hhX) - R;
      } else {
        cTop = cTopB; cBot = cBotB;
        if (cTop < 0) roofHit = true;
        if (cBot < 0) lipHit = true;
        if (cross && cross.s > 0 && cross.s < Hh) {
          if (Math.min(cTop, cBot) >= 0) inside = { y: crossState.y, z: crossState.z, vy: crossState.vy, vz: crossState.vz, t: crossState.t };
        } else { cBot = Math.min(cBot, -9); cTop = Math.min(cTop, -9); }      // crossing outside the opening: no clean pass
      }
    }

    let zone = 'short', margin = -9, sVal = crossed ? cross.s : null;
    if (crossed) {
      margin = Math.min(cTop, cBot);
      if (margin >= 0) zone = 'score';                                     // swept disk stays inside the mouth pentagon
      else if (lipHit && !roofHit) zone = 'lowRim';                        // touches the flat-edge lip
      else if (roofHit && !lipHit) zone = 'highRim';                       // touches the gable ridge edge
      else if (lipHit && roofHit) zone = cBot <= cTop ? 'lowRim' : 'highRim';
      else zone = cBot <= cTop ? 'short' : 'long';                         // clean pass under the lip or over the roof
    }
    // Physical outcome names. In both stable states the flat edge A is the bottom lip and the ridge the gable roof
    // on top of the opening (the tip rocks the HIVE: the other CELL comes up the other way up on the far side),
    // so the names are the same.
    // gap = signed 3D clearance to the nearest rim (lip edge or roof); negative = overlap. Only meaningful for
    // shots that reach the opening plane (crossed).
    const gap = crossed ? Math.min(gLip, gRoof) : null;
    if (!trace) return { rpm, margin, zone, crossed, s: sVal, cross, gap };

    // ---------- trace mode: complete the flight for the animation ----------
    const lin = launchInfo(c.p, rpm);
    const base = { rpm, margin, zone, crossed, s: sVal, cross, gap, vfw: lin.vfw / INCH_M, v0: lin.v0 / INCH_M, spin, alphaDeg: c.th * R2D };
    const arc = hoodArc(c, rpm), T = arc.T;          // in-launcher travel: midtake end -> around the flywheel -> release
    if (zone !== 'score') {
      // Miss: fly the whole path again with HIVE solid contacts (see missTrace).
      const mt = missTrace(c, spin, vy0, vz0);
      const trm = arc.pts.concat(mt.trace.slice(1).map((q) => [q[0] + T, q[1], q[2]]));
      return Object.assign(base, { trace: trm, cellRest: null, inCellTrace: null, apex: mt.apex, apexT: mt.apexT + T, flightTime: mt.endT + T, landed: { y: mt.endY, z: mt.endZ }, hit: mt.hit });
    }
    // Score: the primary 1 ms trace up to the moment the ball is fully through the mouth, then the in-CELL bounce.
    let cellRest = null, inCellTrace = null;
    if (inside) {
      const ic = inCellFrom(c, inside);
      cellRest = ic.rest; inCellTrace = ic.trace;
      for (const q of ic.trace) tr.push(q);
    }
    tr.sort((a, b) => a[0] - b[0]);
    const full = arc.pts.concat(tr.slice(1).map((q) => [q[0] + T, q[1], q[2]]));
    // true peak height of the trace (including the in-CELL motion); trace z is in inches
    let apexIn = -Infinity, apexTIn = 0;
    for (const q of full) if (q[2] > apexIn) { apexIn = q[2]; apexTIn = q[0]; }
    return Object.assign(base, { trace: full, cellRest, inCellTrace, apex: apexIn, apexT: apexTIn, flightTime: full[full.length - 1][0], landed: null });
  }

  function evalShot(c, rpm) { return runShot(c, rpm, false); }
  function simulateShot(p, state, rpm) {
    const c = makeCtx(p, state);
    const r = runShot(c, rpm, true);
    r.opening = c.op;
    return r;
  }

  // ---------------- RPM solver ----------------
  // Every RPM interval (0..rpmMax) that puts the POLLEN cleanly through the open CELL.
  // Coarse scan every `step` rpm with a bisected edge at each sign change.  A narrow window (a few rpm wide:
  // the last windows near 31 in) can hide between two coarse samples, so each coarse local maximum that still
  // misses is refined with a golden-section search of the margin; if the peak is >= 0 the two edges of that
  // window are bisected out.
  function solveWindow(p, state, opts = {}) {
    const rpmMax = opts.rpmMax ?? 6000;
    const step = opts.step ?? 20;
    const c = makeCtx(p, state);
    const evS = (rpm) => evalShot(c, rpm);
    const ev = (rpm) => evS(rpm).margin;
    const bisect = (lo, hi, loVal) => {
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        if ((ev(mid) >= 0) === loVal) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const wins = [], rr0 = [], mm0 = [];
    const m0 = ev(0);
    let inside = m0 >= 0, start = inside ? 0 : null, prevR = 0;
    rr0.push(0); mm0.push(m0);
    for (let r = step; r <= rpmMax + 1e-9; r += step) {
      const rr = Math.min(r, rpmMax), m = ev(rr), sc = m >= 0;
      if (sc !== inside) {
        const b = bisect(prevR, rr, inside);
        if (sc) start = b; else { if (start !== null) wins.push([start, b]); start = null; }
        inside = sc;
      }
      rr0.push(rr); mm0.push(m);
      prevR = rr;
      if (rr >= rpmMax) break;
    }
    if (inside && start !== null) wins.push([start, rpmMax]);
    const golden = (a, b) => {
      const gr = 0.6180339887498949;
      let x1 = b - gr * (b - a), x2 = a + gr * (b - a), f1 = ev(x1), f2 = ev(x2);
      for (let i = 0; i < 14; i++) {
        if (f1 < f2) { a = x1; x1 = x2; f1 = f2; x2 = a + gr * (b - a); f2 = ev(x2); }
        else { b = x2; x2 = x1; f2 = f1; x1 = b - gr * (b - a); f1 = ev(x1); }
      }
      return f1 >= f2 ? [x1, f1] : [x2, f2];
    };
    for (let i = 1; i < rr0.length - 1; i++) {
      if (!(mm0[i] < 0 && mm0[i] >= mm0[i - 1] && mm0[i] >= mm0[i + 1])) continue;
      const pk = golden(rr0[i - 1], rr0[i + 1]);
      if (pk[1] > 1e-9) wins.push([bisect(rr0[i - 1], pk[0], false), bisect(pk[0], rr0[i + 1], true)]);
    }
    wins.sort((a, b) => a[0] - b[0]);
    const windows = wins.filter(([a, b]) => b - a > 0.5).map(([a, b]) => ({ lo: +a.toFixed(1), hi: +b.toFixed(1) }));
    let sweet = null;
    for (const w of windows) {
      const mid = (w.lo + w.hi) / 2;
      w.mid = +mid.toFixed(1); w.margin = +ev(mid).toFixed(2);
      if (!sweet || (w.hi - w.lo) > (sweet.hi - sweet.lo)) sweet = w;
    }
    const curve = [], seen = new Set();
    const add = (r) => { r = Math.max(0, Math.min(rpmMax, r)); const k = Math.round(r); if (seen.has(k)) return; seen.add(k); const e = evS(k); curve.push({ rpm: k, margin: e.margin, crossed: e.crossed }); };
    for (let r = 0; r <= rpmMax; r += 100) add(r);
    for (const w of windows) { add(w.lo); add(w.hi); add(w.mid); }
    curve.sort((a, b) => a.rpm - b.rpm);
    let exit = null;
    if (sweet) { const vAt = (rpm) => launchInfo(p, rpm).v0 / INCH_M; exit = { min: vAt(sweet.lo), mid: vAt(sweet.mid), max: vAt(sweet.hi) }; }
    const maxExit = launchInfo(p, rpmMax).v0 / INCH_M;
    return { state, rpmMax, windows, sweet, curve, exit, maxExit, opening: c.op };
  }

  // ---------------- launcher run (up-close animation physics) ----------------
  // The POLLEN comes up the hook at the midtake ball speed, reaches the Launch Ramp straight below the shaft
  // (phi0 = -90 deg), is pinched between the spinning drum (r 1.417 in, "Body2") and the ramp groove (drum overlap =
  // squeeze), and leaves at the ramp exit face (phi1 = -15 deg) at the flight-model exit speed v0 = grip * drum rim
  // speed.  Between entry and exit the ball speeds up at a constant rate along the r = ballR circle about the shaft
  // (same circle as hoodArc).  The ramp exit sets the launch: the hood angle does not change it.
  function launcherRun(p) {
    const S = CAD.shooter;
    const w = (2 * Math.PI / 60) * p.shooter;              // drum angular speed, rad/s
    const vRim = w * S.drumR;                              // drum rim speed, in/s
    const vExit = p.grip * vRim;                           // POLLEN exit speed, in/s (same as launchInfo)
    const mk = midtakeKin(p);
    const vIn = Math.min(mk.ballSpeed, Math.max(vExit, 0)); // arrival speed at the ramp, in/s
    const phi0 = S.rampFromDeg * D2R, phi1 = S.rampToDeg * D2R;
    const len = S.ballR * (phi1 - phi0);                   // ramp arc length, in
    const a = len > 1e-9 ? (vExit * vExit - vIn * vIn) / (2 * len) : 0;
    const T = vExit + vIn > 1e-6 ? (2 * len) / (vExit + vIn) : Infinity;
    const spinExit = Math.abs(p.spin) * vExit / (p.ballDia / 2);   // topspin at exit, rad/s
    // the spinning drum grips the arriving ball only when its rim drives faster than the ball comes in
    const grips = vExit > vIn + 0.05 && vExit > 0.5;
    return { w, vRim, vExit, vIn, phi0, phi1, len, a, T, squeeze: S.squeeze, spinExit, grips };
  }

  // ---------------- motor kinematics ----------------
  function driveKin(p) {
    const keys = ['fl', 'fr', 'bl', 'br'];
    const wheelRpm = keys.map((k) => p[k] * p.driveRatio);
    const avg = wheelRpm.reduce((a, b) => a + b, 0) / 4;
    const r = CAD.wheelRadius;
    const speed = (2 * Math.PI / 60) * avg * r;            // in/s, free-speed estimate
    const left = (wheelRpm[0] + wheelRpm[2]) / 2, right = (wheelRpm[1] + wheelRpm[3]) / 2;
    const yawRate = ((right - left) * (2 * Math.PI / 60) * r) / (2 * CAD.wheelBaseHalf); // rad/s
    const vis = (2 * Math.PI / 60) * Math.abs(p.fr) * p.driveRatio;   // near (right) wheel angular speed
    return { wheelRpm, avgWheelRpm: avg, speed, left, right, yawRate, spread: Math.max(...wheelRpm) - Math.min(...wheelRpm) };
  }

  let _path = null;
  function midtakePath() {
    if (_path) return _path;
    // POLLEN-centre path built in data.js from the CAD faces: floor -> belly plate "Part 19" -> Ramp Plate ->
    // Left/Right Ramp chute -> turret deck hole -> Left/Right Ball Guide hook -> hood entry.  The points are already
    // dense along every arc, so the polyline follows the CAD faces as it is.
    const pts = CAD.midtake.ballPath.map((q) => [q[0], q[1]]);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    _path = { pts, cum, length: cum[cum.length - 1], spacing: 3.0 };
    return _path;
  }
  function pathAt(s) {
    const pth = midtakePath(), { pts, cum } = pth;
    if (s <= 0) return pts[0].slice();
    if (s >= pth.length) return pts[pts.length - 1].slice();
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const f = (s - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]);
    return [pts[lo][0] + f * (pts[hi][0] - pts[lo][0]), pts[lo][1] + f * (pts[hi][1] - pts[lo][1])];
  }

  function midtakeKin(p) {
    const r = p.rollerDia / 2;
    const rollerRpm = p.intake * p.midtakeRatio;
    const surface = (2 * Math.PI / 60) * rollerRpm * r;   // in/s roller surface speed
    const ballSpeed = surface * p.feedSlip;               // in/s along the path
    const path = midtakePath();
    return {
      rollerRpm, surface, ballSpeed, pathLen: path.length,
      transit: ballSpeed > 0.5 ? path.length / ballSpeed : Infinity,
      interval: ballSpeed > 0.5 ? path.spacing / ballSpeed : Infinity,
      moving: surface >= 2,
    };
  }

  // ---------------- HIVE contents / tipping ----------------
  function tipThreshold(p) { return p.tipThreshold; }
  function newHive() { return { state: 0, weight: 0, tips: 0, contents: [] }; }
  // Adds one POLLEN that came to rest inside the up CELL. Returns true when the HIVE tips.
  function scorePollen(hive, p, rest) {
    hive.contents.push(rest);
    hive.weight += 1;
    if (hive.weight >= p.tipThreshold - 1e-9) {
      hive.tips += 1; hive.state = 1 - hive.state; hive.weight = 0; hive.contents = [];
      return true;
    }
    return false;
  }
  function hivePoints(hive) { return hive.tips * MANUAL.pointsTip + hive.contents.length * MANUAL.pointsCell; }

  return {
    hiveGeometry, hivePhi, opening, hiveCells, upCell, farSideNeedDeg, farSideDropDeg: FAR_DROP_DEG, bodyToWorld, worldToBody, robotLimits,
    launchInfo, rpmForExitSpeed, makeCtx, simulateShot, evalShot, solveWindow, launcherRun,
    driveKin, midtakePath, pathAt, midtakeKin, tipThreshold, ROOF_SIN,
    newHive, scorePollen, hivePoints,
  };
})(typeof module !== 'undefined' ? require('./data.js') : BIO_DATA);
if (typeof module !== 'undefined') module.exports = BIO_MODEL;
