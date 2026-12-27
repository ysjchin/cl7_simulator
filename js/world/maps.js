// Two real roads, unpacked from js/data: Route 9 (九號幹線) and Route Twisk (荃錦公路).
// Plain numbers only, so the tests can drive on them without a browser.
//
// World: x east, z south, y up, metres, from the grid point E 828000 N 832000.
// Distance s runs along the road and offset d is positive to the right. On Route 9 the line d = 0
// is the edge of the lanes beside the median, so our own lanes lie at d < 0.
import { Road } from './road.js';

export const LW = 3.65;                                                   // lane width
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), median = (a, b, c) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));

// ---- reading the packed numbers: seven bits to the byte, small numbers first
class Bytes {
  constructor(text) { const s = atob(text), n = s.length, b = this.b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = s.charCodeAt(i); this.p = 0; }
  u() { let v = 0, k = 1; for (;;) { const c = this.b[this.p++]; if (c === undefined) throw new Error('map data ended early'); v += (c & 127) * k; if (c < 128) return v; k *= 128; } }
  z() { const v = this.u(); return v & 1 ? -(v + 1) / 2 : v / 2; }
  // the same value many times over
  runs(n, A = Uint8Array) { const a = new A(n); for (let i = 0; i < n;) { const v = this.u(), m = this.u(); a.fill(v, i, i += m); } return a; }
  steps(n, k) { const a = new Float32Array(n); let v = 0; for (let i = 0; i < n; i++) { v += this.z(); a[i] = v / k; } return a; }
  // control points: first value, first step, then changes of step; centimetres
  bends(n) { const a = new Float64Array(n); let v = this.z(), d = this.z(); a[0] = v / 100; a[1] = (v += d) / 100; for (let i = 2; i < n; i++) { d += this.z(); a[i] = (v += d) / 100; } return a; }
  // a grid of heights, each foretold from its neighbours to the left and above
  grid(nx, ny) { const a = new Float32Array(nx * ny); let run = 0; for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) { let q = 0; if (run) run--; else { q = this.u(); if (!q) run = this.u(); else q = q & 1 ? -(q + 1) / 2 : q / 2; } const l = k ? a[i - 1] : 0, u = j ? a[i - nx] : 0, c = k && j ? a[i - nx - 1] : 0; a[i] = q + median(l, u, l + u - c); } return a; }
}
// a smooth curve through control points: `step` metres between them, one value for every sample of the road
const curve = (C, L, seg, n, first, closed) => { const o = new Float64Array(n), N = C.length; for (let i = 0; i < n; i++) { const t = i * L / (closed ? n : n - 1) / L * seg, k = Math.min(seg - 1, Math.floor(t)), f = t - k, g = 1 - f, q = closed ? j => C[(k + j - 1 + N) % N] : j => C[k + j]; o[i] = (g * g * g * q(0) + (3 * f * f * f - 6 * f * f + 4) * q(1) + (-3 * f * f * f + 3 * f * f + 3 * f + 1) * q(2) + f * f * f * q(3)) / 6; } void first; return o; };

// what stands beside the road, knot by knot: heights and kinds of ground at seven distances either side
export const LAND = { grass: 0, wood: 1, town: 2, water: 3, farm: 4, open: 5 };
function verge(D, n, OFF, k, kr) {
  const g = new Bytes(D.ground), H = Array.from({ length: 14 }, () => g.steps(n, k)), L = g.steps(n, kr), R = g.steps(n, kr), t = new Bytes(D.land), T = Array.from({ length: 14 }, () => t.runs(n));
  return { off: OFF, H, T, L, R };                                        // columns 0..6 left, far to near; 7..13 right, near to far
}
const lower = (h, text) => { const b = new Bytes(text), n = b.u(); let i = 0; for (let k = 0; k < n; k++) { i += b.u(); h[i] -= b.u() / 2; } };
const sea = h => { for (let i = 0; i < h.length; i++) if (h[i] <= 0) h[i] = -6; return h; };

// heights of the whole New Territories every 125 m, and tall buildings
function country(K, drop) { const b = new Bytes(K.DATA.terrain), nx = b.u(), ny = b.u(), h = sea(b.grid(nx, ny)); if (drop) lower(h, drop); return { x: -17000, z: -13000, step: 125, nx, ny, h }; }
function towers(K) { const b = new Bytes(K.DATA.towers), n = b.u(), out = []; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += b.z(); z += b.z(); out.push([x * 5, z * 5, b.u() * 2]); } return out; }

// ---- Route 9, clockwise: Tsuen Wan, Tuen Mun, Yuen Long, Sheung Shui, Tai Po, Sha Tin and back
export function route9(M, K) {
  const D = M.DATA, b = new Bytes(D.line), nc = b.u(), L = b.u() / 100, X = b.bends(nc), Z = b.bends(nc), q = new Bytes(D.height), hc = q.bends(nc);
  const chunks = 354, n = chunks * 50, o = new Bytes(D.opposite), N = o.u(), od = o.steps(N, 20), oh = o.steps(N, 50), H = L / N, a = new Bytes(D.attributes);
  const lanes = a.runs(N), ol = a.runs(N), lim = a.runs(N), flag = a.runs(N), wallL = a.runs(N), wallR = a.runs(N), name = a.runs(N); for (const A of [lanes, ol]) for (let i = 0; i < N;) { let j = i; while (j < N && A[j] === A[i]) j++; const p = A[(i + N - 1) % N], q = A[j % N]; if (j - i < 3 && A[i] > p && A[i] > q) A.fill(Math.max(p, q), i, j); i = j; }
  const road = new Road({ X: curve(X, L, nc, n, 0, true), Z: curve(Z, L, nc, n, 0, true), Y: curve(hc, L, hc.length, n, 0, true), length: L, closed: true, bank: s => (lim[Math.floor(s / H) % N] * 10) ** 2 / 282.8, bankMax: .06, left: 12, right: 1 });
  const e = new Bytes(D.buildings), box = [], nb = e.u(); for (let c = 0; c < nb; c++) { let d = 0; for (let k = e.u(); k > 0; k--) { const s = c * 200 + e.u(); d += e.z(); const l = e.u(), w = e.u(), m = e.u(), h = e.u(); box.push({ s, d: d / 2, l, w, turn: (m >> 2) * Math.PI / 32, kind: m & 3, h }); } }
  const r = new Bytes(D.ramps), ramps = []; for (let c = r.u(); c > 0; c--) { const m = r.u(), ln = r.u(); let s = r.u(), d = 0, h = 0; const P = []; for (let k = 0; k < m; k++) { s += r.z(); d += r.z(); h += r.z(); P.push([s / 5, d / 5, h / 5]); } ramps.push({ lanes: ln, P }); }
  const v = new Bytes(D.over), over = []; let s = 0; for (let c = v.u(); c > 0; c--) { s += v.u(); const turn = v.u() * Math.PI / 64, w = v.u() / 2, m = v.u(); over.push({ s, turn, w, layer: m >> 1, foot: !!(m & 1) }); }
  const at = (A, s) => A[Math.floor(road.wrap(s) / H + .5) % N], mix = (A, s) => { const f = road.wrap(s) / H, i = Math.floor(f), t = f - i; return A[i % N] * (1 - t) + A[(i + 1) % N] * t; };
  return widths(verges({
    id: 'highway', road, chunks, N, H, lanes, ol, od, oh, wallL, wallR, box, ramps, over, verge: verge(D, N, [3, 8, 16, 30, 55, 95, 160], 4, .5), names: M.NAMES, exits: M.EXITS, ahead: M.AHEAD,
    lanesAt: s => at(lanes, s), oppAt: s => at(ol, s), limAt: s => at(lim, s) * 10, nameAt: s => M.NAMES[at(name, s)], at, mix, bridge: s => at(flag, s) & 1, tunnel: s => at(flag, s) & 2, oBridge: s => at(flag, s) & 4, oTunnel: s => at(flag, s) & 8,
    gap: s => mix(od, s), lift: s => mix(oh, s), land: [country(K, D.lower)], towers: towers(K),
  }));
}
// Route 9: how wide the lanes (e, oe) and the shoulders (sh, os) are at any place, ours and the other side's, changing gently
// where lanes come and go; and the samples of the road where a slip road leaves the edge open
function widths(m) {
  const { N, H, road } = m, n = road.n, I = i => (i + N) % N, soft = (F, k) => { let a = Float32Array.from(F); for (let r = 0; r < k; r++) a = a.map((v, i) => (a[I(i - 1)] + 2 * v + a[I(i + 1)]) / 4); return a; };
  const knot = F => s => { const f = road.wrap(s) / H, i = Math.floor(f), t = f - i; return F[i % N] * (1 - t) + F[(i + 1) % N] * t; }, verge = (tun, br) => Float32Array.from({ length: N }, (_, i) => tun(i * H) ? .8 : m.limAt(i * H) >= 80 && !br(i * H) ? 2.7 : 1.1);
  m.e = knot(soft(m.lanes, 1).map(v => v * LW)); m.oe = knot(soft(m.ol, 1).map(v => v * LW)); m.sh = knot(soft(verge(m.tunnel, m.bridge), 4)); m.os = knot(soft(verge(m.oTunnel, m.oBridge), 4)); m.gapL = new Uint8Array(n); m.gapR = new Uint8Array(n);
  for (const r of m.ramps) { r.w = r.lanes * 3.5 / 2 + .9; for (let k = 0; k < r.P.length - 1; k++) { const [s0, d0] = r.P[k], [s1, d1] = r.P[k + 1], q = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 4)); for (let j = 0; j <= q; j++) { const s = s0 + (s1 - s0) * j / q, d = d0 + (d1 - d0) * j / q, i = Math.floor(road.wrap(s) / road.ds) % n, right = d > 0, lim = right ? m.gap(s) + m.oe(s) + m.os(s) : m.e(s) + m.sh(s); if (Math.abs(d) - r.w < lim + 1.1) for (let u = -2; u <= 2; u++) (right ? m.gapR : m.gapL)[(i + u + n) % n] = 1; } } }
  return m;
}
// ---- Route Twisk, from Tsuen Wan over the pass below Tai Mo Shan to Shek Kong; `back` drives it the other way
export function twisk(M, K, back = false) {
  const D = M.DATA, b = new Bytes(D.line), nc = b.u(), L = b.u() / 100, X = b.bends(nc), Z = b.bends(nc), q = new Bytes(D.height), hc = q.bends(nc), n = Math.round(L / 2) + 1, a = new Bytes(D.attributes), N = a.u(), H = L / (N - 1); let flag = a.runs(N);
  const A = [X, Z, hc].map(C => curve(C, L, C.length - 3, n, 0, false)), V = verge(D, N, [1.5, 4, 8, 14, 24, 40, 65], 5, 2), flip = s => back ? L - s : s;
  if (back) { A.forEach(f => f.reverse()); flag = flag.slice().reverse(); V.H.reverse(); V.T.reverse(); for (const f of [...V.H, ...V.T, V.L, V.R]) f.reverse(); [V.L, V.R] = [V.R, V.L]; }
  const road = new Road({ X: A[0], Z: A[1], Y: A[2], length: L, closed: false, bank: () => 10, bankMax: .065, left: 3.95, right: 3.95 });
  const e = new Bytes(D.buildings), box = []; let x = 0, z = 0; for (let k = e.u(); k > 0; k--) { x += e.z(); z += e.z(); const l = e.u(), w = e.u(), m = e.u(), h = e.u(); box.push({ x: x / 2, z: z / 2, l, w, turn: (m >> 2) * Math.PI / 32, kind: m & 3, h }); }
  const t = new Bytes(D.terrain), tx = t.z(), tz = t.z(), nx = t.u(), ny = t.u(), h = sea(t.grid(nx, ny)); lower(h, D.lower);
  const chunks = Math.round(L / 160), at = (F, s) => F[clamp(Math.floor(s / H + .5), 0, N - 1)], mix = (F, s) => { const f = clamp(s / H, 0, N - 1.001), i = Math.floor(f); return F[i] + (F[i + 1] - F[i]) * (f - i); };
  return verges({
    id: 'touge', road, chunks, N, H, box, ramps: [], over: [], verge: V, back, places: M.PLACES.map(p => [flip(p[0]), p[1], p[2]]).sort((p, q) => p[0] - q[0]), stops: M.STOPS.map(flip).sort((p, q) => p - q), at, mix,
    limAt: () => 50, nameAt: () => ['荃錦公路', 'Route Twisk'], bridge: s => at(flag, s) & 1, tunnel: () => 0, land: [country(K), { x: tx, z: tz, step: 40, nx, ny, h }], towers: towers(K),
  });
}
// Height of the ground beside the road, measured from the road's own level at that place, and the kind of land there.
// `out` (0 = the kerb) is how far the point lies beyond the edge of the paved strip.
export function verges(map) {
  const V = map.verge, H = map.H, N = map.N, closed = map.road.closed, two = !!map.lanes, half = 3.95, I = k => closed ? (k + N) % N : clamp(k, 0, N - 1);
  const edge = (k, right) => !two ? half : right ? map.od[k] + map.ol[k] * LW + 1.2 : map.lanes[k] * LW + 1.2, col = (k, j, right) => Math.min(V.off[j], (right ? V.R : V.L)[k]);
  const one = (k, d) => { const r = d > 0, a = Math.abs(d) - edge(k, r); if (a <= 0) return 0; let p = 0, h = 0; for (let j = 0; j < 7; j++) { const q = col(k, j, r), y = V.H[r ? 7 + j : 6 - j][k]; if (a <= q) return q > p ? h + (y - h) * (a - p) / (q - p) : y; p = q; h = y; } return h; };
  const knot = s => { const f = (closed ? map.road.wrap(s) : clamp(s, 0, map.road.length)) / H, k = Math.floor(f); return [I(k), I(k + 1), f - k]; };
  map.edge = (s, right) => { const [a, b, t] = knot(s); return edge(a, right) * (1 - t) + edge(b, right) * t; }; map.reach = (s, right) => { const [a, b, t] = knot(s), F = right ? V.R : V.L; return F[a] * (1 - t) + F[b] * t; };
  map.ground = (s, d) => { const [a, b, t] = knot(s); return one(a, d) * (1 - t) + one(b, d) * t; };
  // column j (0 near, 6 far) at place s: [offset beyond the edge, height, kind of land]
  map.column = (s, j, right) => { const [a, b, t] = knot(s), q = right ? 7 + j : 6 - j; return [col(a, j, right) * (1 - t) + col(b, j, right) * t, V.H[q][a] * (1 - t) + V.H[q][b] * t, V.T[q][t < .5 ? a : b]]; };
  map.kind = (s, d) => { const [a, b, t] = knot(s), k = t < .5 ? a : b, r = d > 0, u = Math.abs(d) - edge(k, r); let j = 0; while (j < 6 && col(k, j, r) < u) j++; return V.T[r ? 7 + j : 6 - j][k]; };
  return map;
}
// the height of the country at a point, from the grids (the finest one that covers it)
export function heightIn(land, x, z) {
  for (let k = land.length - 1; k >= 0; k--) { const g = land[k], fx = (x - g.x) / g.step, fz = (z - g.z) / g.step; if (fx < 0 || fz < 0 || fx >= g.nx - 1 || fz >= g.ny - 1) continue; const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * g.nx + i, h = g.h; return u + v < 1 ? h[a] + (h[a + 1] - h[a]) * u + (h[a + g.nx] - h[a]) * v : h[a + g.nx + 1] + (h[a + g.nx] - h[a + g.nx + 1]) * (1 - u) + (h[a + 1] - h[a + g.nx + 1]) * (1 - v); }
  return -6;
}
