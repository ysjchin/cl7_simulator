// A road as a line of samples: where it goes, how steep it is, how it leans.
// Plain numbers only, so the tests can drive on it without a browser.
//
// World: x east, z south, y up. Distance s runs along the road, offset d is positive to the right.

const catmull = (p0, p1, p2, p3, t) => {                 // centripetal, so hairpins keep their shape
  const D = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
  const t1 = D(p0, p1), t2 = t1 + D(p1, p2), t3 = t2 + D(p2, p3), u = t1 + (t2 - t1) * t, out = [0, 0];
  for (let k = 0; k < 2; k++) {
    const a1 = (t1 - u) / t1 * p0[k] + u / t1 * p1[k], a2 = (t2 - u) / (t2 - t1) * p1[k] + (u - t1) / (t2 - t1) * p2[k], a3 = (t3 - u) / (t3 - t2) * p2[k] + (u - t2) / (t3 - t2) * p3[k];
    const b1 = (t2 - u) / t2 * a1 + u / t2 * a2, b2 = (t3 - u) / (t3 - t1) * a2 + (u - t1) / (t3 - t1) * a3;
    out[k] = (t2 - u) / (t2 - t1) * b1 + (u - t1) / (t2 - t1) * b2;
  }
  return out;
};

export class Road {
  // points: [x, z, y]. left / right: half widths of the paved strip, metres
  constructor({ points, left, right, ds = 2, bankMax = .06 }) {
    const n = points.length, raw = [];
    for (let i = 0; i < n; i++) {
      const p = k => points[(i + k + n) % n], m = Math.max(4, Math.ceil(Math.hypot(p(1)[0] - p(0)[0], p(1)[1] - p(0)[1]) / 1));
      for (let j = 0; j < m; j++) { const t = j / m, q = catmull(p(-1), p(0), p(1), p(2), t); raw.push([q[0], q[1], p(0)[2] + (p(1)[2] - p(0)[2]) * t]); }
    }
    const acc = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; acc.push(acc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = acc[raw.length], N = this.n = Math.round(L / ds); this.length = L; this.ds = L / N; this.left = left; this.right = right;
    const A = () => new Float32Array(N); Object.assign(this, { X: A(), Z: A(), Y: A(), TX: A(), TZ: A(), K: A(), B: A(), G: A() });
    for (let i = 0, j = 1; i < N; i++) { const s = i * this.ds; while (acc[j] < s) j++; const t = (s - acc[j - 1]) / (acc[j] - acc[j - 1]), a = raw[j - 1], b = raw[j % raw.length]; this.X[i] = a[0] + (b[0] - a[0]) * t; this.Z[i] = a[1] + (b[1] - a[1]) * t; this.Y[i] = a[2] + (b[2] - a[2]) * t; }
    const blur = (F, w, rounds) => { for (let r = 0; r < rounds; r++) { const g = F.slice(); for (let i = 0; i < N; i++) { let q = 0; for (let k = -w; k <= w; k++) q += g[(i + k + N) % N]; F[i] = q / (2 * w + 1); } } };
    blur(this.Y, Math.round(24 / this.ds), 3);
    for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i + N - 1) % N, dx = this.X[a] - this.X[b], dz = this.Z[a] - this.Z[b], l = Math.hypot(dx, dz); this.TX[i] = dx / l; this.TZ[i] = dz / l; this.G[i] = (this.Y[a] - this.Y[b]) / (2 * this.ds); }
    for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i + N - 1) % N; this.K[i] = (this.TX[b] * this.TZ[a] - this.TZ[b] * this.TX[a]) / (2 * this.ds); }      // + turns right
    blur(this.K, Math.round(6 / this.ds), 2);
    for (let i = 0; i < N; i++) this.B[i] = -Math.max(-bankMax, Math.min(bankMax, this.K[i] * 4.2));       // height falls towards the inside of the bend
    blur(this.B, Math.round(14 / this.ds), 2);
  }
  wrap(s) { return ((s % this.length) + this.length) % this.length; }
  // position, height and direction at distance s, offset d
  at(s, d = 0, o = {}) {
    const f = this.wrap(s) / this.ds, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f), m = (F) => F[i] + (F[j] - F[i]) * t;
    const tx = m(this.TX), tz = m(this.TZ), l = Math.hypot(tx, tz) || 1; o.tx = tx / l; o.tz = tz / l; o.b = m(this.B); o.g = m(this.G); o.k = m(this.K);
    o.x = m(this.X) - o.tz * d; o.z = m(this.Z) + o.tx * d; o.y = m(this.Y) + o.b * d; o.yaw = Math.atan2(-o.tx, -o.tz); return o;
  }
  // nearest point on the centre line; `hint` is the previous sample number
  locate(x, z, hint = -1, o = {}) {
    let best = 1e18, k = 0; const N = this.n, test = i => { const d = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (d < best) { best = d; k = i; } };
    if (hint >= 0) { for (let i = -14; i <= 14; i++) test((hint + i + N) % N); if (best > 900) hint = -1; }
    if (hint < 0) { best = 1e18; for (let i = 0; i < N; i += 3) test(i); const c = k; for (let i = -3; i <= 3; i++) test((c + i + N) % N); }
    const dx = x - this.X[k], dz = z - this.Z[k], along = dx * this.TX[k] + dz * this.TZ[k];
    this.at(k * this.ds + along, 0, o); o.i = k; o.s = this.wrap(k * this.ds + along); o.d = (x - o.x) * -o.tz + (z - o.z) * o.tx; o.y += o.b * o.d; return o;
  }
}
