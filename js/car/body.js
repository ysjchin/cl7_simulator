// Bodywork: stretches a skin over the measured feature lines (shape.js), then cuts lamps,
// glass, grille and shut lines out of that one skin so every panel keeps its curvature.
import { Mesh, ST, spline, skin, gridMesh, split, walls, shifted, outline } from './surface.js';
import { AXLE, PLAN, BODY, CABIN, HOOD, ROOF, BOOT, COWL, CUTS, SIDE, CREASE, SILL } from './shape.js';
export { AXLE };

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bell = (x, w) => Math.exp(-(x * x) / (w * w));
// rounded ridge: 1 on the line, falling straight away to 0 at distance w
const ridge = (d, w, r) => Math.max(0, 1 - (Math.sqrt(d * d + r * r) - r) / w) ** 1.25;

// ── lines ──────────────────────────────────────────────────────────────────────
// local cubic through unevenly spaced points
export function hermite(t, y) {
  const n = t.length, m = y.map((_, i) => {
    if (!i || i === n - 1) { const a = i ? n - 2 : 0; return (y[a + 1] - y[a]) / (t[a + 1] - t[a]); }
    const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i]; return ((y[i] - y[i - 1]) / h0 * h1 + (y[i + 1] - y[i]) / h1 * h0) / (h0 + h1);
  });
  return x => {
    let i = 1; while (i < n - 1 && x > t[i]) i++;
    const h = t[i] - t[i - 1], s = Math.max(0, Math.min(1, (x - t[i - 1]) / h)), s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i - 1] + (s3 - 2 * s2 + s) * h * m[i - 1] + (3 * s2 - 2 * s3) * y[i] + (s3 - s2) * h * m[i];
  };
}
// Feature line through measured points [u, x, y, z], blurred along its length: that takes the
// measuring noise out and leaves clean reflections. Mirrored across the centre line at both ends.
function feature(q, end, sigma) {
  q = q.slice().sort((a, b) => a[0] - b[0]); const uniq = []; for (const p of q) if (!uniq.length || p[0] > uniq[uniq.length - 1][0] + .5) uniq.push(p); q = uniq;
  const f = [1, 2, 3].map(k => hermite(q.map(p => p[0]), q.map(p => p[k]))), n = Math.round(end / 7), h = end / n, R = Math.ceil(3 * sigma / h), K = [];
  let sum = 0; for (let i = -R; i <= R; i++) { const w = Math.exp(-.5 * (i * h / sigma) ** 2); K.push(w); sum += w; }
  const T = Array.from({ length: n + 1 }, (_, i) => f.map(g => g(i * h))), V = [];
  for (let i = 0; i <= n; i++) { const o = [0, 0, 0]; for (let k = -R; k <= R; k++) { let j = i + k, s = 1; if (j < 0) { j = -j; s = -1; } else if (j > n) { j = 2 * n - j; s = -1; } const w = K[k + R] / sum, p = T[j]; o[0] += w * p[0]; o[1] += w * p[1] * s; o[2] += w * p[2]; } V.push(o); }
  V[0][1] = V[n][1] = 0;
  return u => { const t = Math.max(0, Math.min(n, u / h)), i = Math.min(n - 1, Math.floor(t)), a = t - i; return [0, 1, 2].map(k => lerp(V[i][k], V[i + 1][k], a)); };
}

// ── distance round the car ─────────────────────────────────────────────────────
const RING = (() => {
  const t = [0]; for (let i = 1; i < PLAN.length; i++) t.push(t[i - 1] + Math.hypot(PLAN[i][0] - PLAN[i - 1][0], PLAN[i][1] - PLAN[i - 1][1]));
  const fx = hermite(t, PLAN.map(p => p[0])), fy = hermite(t, PLAN.map(p => p[1])), L = t[t.length - 1], n = Math.round(L / 6), pts = Array.from({ length: n + 1 }, (_, i) => [fx(L * i / n), fy(L * i / n)]);
  const u = [0]; for (let i = 1; i <= n; i++) u.push(u[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, u, end: u[n] };
})();
const UEND = RING.end;
const nearest = (P, U, x, y) => {
  let best = 1e18, u = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))), d = (a[0] + ex * t - x) ** 2 + (a[1] + ey * t - y) ** 2; if (d < best) { best = d; u = lerp(U[i - 1], U[i], t); } }
  return u;
};
const near = (x, y) => nearest(RING.pts, RING.u, x, y);
const LINES = BODY.map(l => feature(l.p.map(p => [near(p[0], p[1]), ...p]), UEND, l.s));
export const EDGE = LINES[LINES.length - 1];                             // bonnet cut / waist / boot cut

const bisect = (f, a, b, v) => { const up = f(b) > f(a); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if ((f(m) < v) === up) a = m; else b = m; } return (a + b) / 2; };
const ringAt = u => { const n = RING.u.length - 1; let i = Math.max(1, Math.min(n, Math.round(u / RING.end * n))); while (i > 1 && RING.u[i - 1] >= u) i--; while (i < n && RING.u[i] < u) i++; const t = (u - RING.u[i - 1]) / (RING.u[i] - RING.u[i - 1]); return [lerp(RING.pts[i - 1][0], RING.pts[i][0], t), lerp(RING.pts[i - 1][1], RING.pts[i][1], t)]; };
const memo = f => { const seen = new Map(); return v => { let r = seen.get(v); if (r === undefined) seen.set(v, r = f(v)); return r; }; };   // the same few places are asked for at every corner of the mesh
const sx = memo(x => bisect(u => ringAt(u)[0], 0, UEND, x)), fy = memo(y => bisect(u => ringAt(u)[1], 0, sx(-200), y)), ry = memo(y => bisect(u => ringAt(u)[1], UEND, sx(2700), y));
export const at = { f: fy, s: sx, r: ry, end: UEND };                     // u from y on the nose, x on the flank, y on the tail

// columns: fine round the lamps and corners, coarser along the doors
const US = []; { const a = sx(-430), b = sx(-150), c = sx(2100), d = sx(2900); const gap = u => u < a ? 12 : u < b ? 18 : u < c ? 34 : u < d ? 22 : 13; for (let u = 0; u < UEND - 5; u += gap(u)) US.push(u); US.push(UEND); }

// ── mesh helpers ───────────────────────────────────────────────────────────────
const merge = (...ms) => { const r = new Mesh(); for (const m of ms) { const b = r.count; for (const v of m.p) r.p.push(v); for (const i of m.i) r.i.push(b + i); } return r; };
const inside = (m, d) => { const r = shifted(m, -d); for (let i = 0; i < r.i.length; i += 3) { const t = r.i[i + 1]; r.i[i + 1] = r.i[i + 2]; r.i[i + 2] = t; } for (let k = 0; k < r.p.length; k += ST) for (let q = 3; q < 6; q++) r.p[k + q] *= -1; return r; };
// open a shut line of width w along f = 0, only where `where` < 0
export function shut(m, f, w, where) {
  const z = where ? split(m, where) : { a: m, b: new Mesh() };
  const o = split(z.a, (...p) => f(...p) - w / 2), i = split(o.a, (...p) => f(...p) + w / 2);
  return { body: merge(o.b, i.a, z.b), gap: i.b };
}
// signed distance to an open polyline, positive on its left
export function track(pts) {
  return (x, y) => {
    let best = 1e18, s = 1;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      let t = (wx * ex + wy * ey) / (ex * ex + ey * ey); if (i > 1 && t < 0) t = 0; if (i < pts.length - 1 && t > 1) t = 1;
      const dx = wx - ex * t, dy = wy - ey * t, d = dx * dx + dy * dy; if (d < best) { best = d; s = ex * wy - ey * wx >= 0 ? 1 : -1; }
    }
    return s * Math.sqrt(best);
  };
}
// finer polyline through measured points
export const fair = (pts, step = 12) => { const t = [0]; for (let i = 1; i < pts.length; i++) t.push(t[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k]))); const L = t[t.length - 1], n = Math.max(2, Math.round(L / step)), f = pts[0].map((_, k) => hermite(t, pts.map(p => p[k]))); return Array.from({ length: n + 1 }, (_, i) => f.map(g => g(L * i / n))); };
// ruled strip between two lines with the same number of points; `bulge` lifts the middle along the normal
export function strip(A, B, { rows = 3, bulge = 0, flip = false } = {}) {
  const pts = A.map((a, i) => { const b = B[i], p = A[Math.max(0, i - 1)], q = A[Math.min(A.length - 1, i + 1)], tx = q.map((v, k) => v - p[k]), w = b.map((v, k) => v - a[k]); let n = [tx[1] * w[2] - tx[2] * w[1], tx[2] * w[0] - tx[0] * w[2], tx[0] * w[1] - tx[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l * (flip ? 1 : -1)); return Array.from({ length: rows + 1 }, (_, j) => { const t = j / rows, h = 4 * bulge * t * (1 - t); return a.map((v, k) => lerp(v, b[k], t) + n[k] * h); }); });
  return gridMesh(pts, { flip });
}

// ── the lower body skin ────────────────────────────────────────────────────────
const RIM = { f: outline(SIDE.archF, { smooth: 2 }), r: outline(SIDE.archR, { smooth: 2 }) };
function sculpt(q, u) {
  const [x, y, z] = q; let out = 0, back = 0; const [px, py] = ringAt(u), c = px > -430 && px < 3250;
  if (c) {
    // rolled lip round the arches
    const d = Math.min(RIM.f(x, z), RIM.r(x, z)); if (d < 90 && z > 215) out += 5.5 * bell(Math.max(0, d) - 6, 26);
    // crease under the handles, sharpest on the rear wing
    const on = smooth(-120, 420, x) * smooth(3270, 3080, x), k = lerp(3.2, 6.5, smooth(1500, 2700, x)); out += on * k * ridge(z - CREASE(x), 95, 9);
    // sill: the bottom of the doors tucks in above the garnish
    const s = smooth(430, 500, x) * smooth(2250, 2180, x), h = z - SILL(x); out += s * (6 * smooth(7, -6, h) - 4 * bell(h - 34, 34));
  }
  // rear bumper: soft break where its top shelf turns down
  if (u > sx(3300)) back += 4 * smooth(sx(3330), ry(600), u) * ridge(z - 684, 60, 8);
  return [x + back * (u > UEND / 2 ? 1 : -1), y + out, z];
}
// Pressed-in areas at the back, in (u, z): the step from bumper shelf to boot lid, and the plate recess. The recess is
// deepest under the lid's edge and runs out to nothing at the bottom; its sides follow the inner ends of the lamps.
// The edges are tighter than the grid, so they are not part of it: contour lines are cut into the finished mesh and
// the dent and its normals are worked out there exactly.
const DISH = [[0, 962], [165, 957], [222, 904], [299, 788], [315, 742]], WALL = 13;
const PLATE = outline([[UEND + 200, 962], ...DISH.slice(1).map(([y, z]) => [ry(y), z]), [UEND + 200, 742]], { round: 1, smooth: 1 });
const LIDLINE = [[5216, 1062], [5231, 1010], [5243, 960], [5250, 909], [5256, 850], [5255, 795], [5259, 770], [5270, 748], [5290, 731], [5316, 720], [5358, 712], [5433, 711], [5503, 715], [5585, 720], [5685, 722], [UEND, 722]];
const LID = outline([...LIDLINE.slice(4), [UEND + 300, 722], [UEND + 300, 850]]);                 // lower half of the lid
// the bumper's shelf dips to the lid all the way round its corner; the recess floor slopes back up to the skin
const dent = (u, z) => (u < 5181 ? 0 : 17 * smooth(-14, 3, -LID(u, z)) * smooth(800, 744, z) + 45 * Math.max(0, Math.min(1, (z - 745) / 206)) * smooth(0, WALL, -PLATE(u, z)));
const dentNormal = (n, u, z) => {
  const hu = (dent(u + .5, z) - dent(u - .5, z)), hz = (dent(u, z + .5) - dent(u, z - .5)), k = Math.hypot(n[0], n[1]) || 1;
  const r = [n[0] / k, n[1] / k - hu, n[2] / k + hz * n[0] / k], l = Math.hypot(...r); return r.map(v => v / l);
};
// The rear corners carry an edge you can put a finger on: down from the boot's corner, through the lamp, round under it
// and on along the shelf of the bumper. Below that the corner is softer.
const away = pts => (x, y) => { let q = 1e18; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], ex = pts[i][0] - ax, ey = pts[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))), dx = x - ax - ex * t, dy = y - ay - ey * t; q = Math.min(q, dx * dx + dy * dy); } return Math.sqrt(q); };
const RUN = [[5785, 686], [5320, 686], [5120, 686], [5060, 690], [5030, 698], [5014, 710], [5005, 726], [4999, 750], [4999, 780], [5002, 820], [5010, 860], [5023, 900], [5043, 929], [5076, 957], [5121, 985], [5171, 1012], [5206, 1036]];
const DOWN = away(RUN.slice(5)), ALONG = away(RUN.slice(0, 6)), FRAME = outline([...RUN, [5230, 1200], [UEND + 300, 1200], [UEND + 300, 686]]);
const CORNER = (u, z) => ((DOWN(u, z) + .01) ** -4 + (ALONG(u, z) + .01) ** -4) ** -.25;           // the two runs melt into each other away from the bend
const fall = (d, w, r) => Math.max(0, 1 - (Math.sqrt(d * d + r * r) - r) / w) ** 2;               // steepest at the edge, landing without a mark
const FROM = 4840, corner = (u, z) => {
  if (u < FROM || z > 1040) return 0;
  return (15 * fall(CORNER(u, z), 135, 2.2) * smooth(1040, 975, z) * (1 - smooth(5070, 5360, u) * smooth(760, 700, z)) + 9 * fall(u - 5033, 135, 22) * smooth(700, 560, z)) * smooth(FROM, FROM + 60, u);
};
// normal of a skin that has been pushed out by e(u, z)
const tilted = (n, u, z, e) => {
  const k = Math.hypot(n[0], n[1]) || 1, hu = e(u + .5, z) - e(u - .5, z), hz = e(u, z + .5) - e(u, z - .5), tu = [n[1] / k, -n[0] / k, 0], tz = [-n[2] * n[0] / k, -n[2] * n[1] / k, k];
  const r = n.map((v, i) => v - hu * tu[i] - hz * k * tz[i]), l = Math.hypot(...r); return r.map(v => v / l);
};
const cutAt = (r, f) => { const c = split(r, f); return merge(c.a, c.b); };
function emboss(m, e, lines) { for (const f of lines) m = cutAt(m, (x, y, z, s) => f(s, z)); for (let k = 0, p = m.p; k < p.length; k += ST) { const u = p[k + 6], z = p[k + 7], h = e(u, z), n = [p[k + 3], p[k + 4], p[k + 5]], l = Math.hypot(n[0], n[1]) || 1, q = tilted(n, u, z, e); p[k] += n[0] / l * h; p[k + 1] += n[1] / l * h; for (let j = 0; j < 3; j++) p[k + 3 + j] = q[j]; } return m; }
function press(m) {
  { const z = split(m, (x, y, z, s) => FROM - s), c = split(z.a, (x, y, z) => z - 1037); let r = c.a; for (const d of [0, -1.6, 1.6, -4, 4, -9, 9, -18, 18]) r = cutAt(r, (x, y, z, s) => FRAME(s, z) - d); for (const d of [-22, -11, 0, 11, 22]) r = merge((c => cutAt(c.a, (x, y, z, s) => s - 5033 - d))(split(r, (x, y, z) => z - 690)), split(r, (x, y, z) => z - 690).b);
    r = emboss(r, corner, []);
    m = merge(z.b, c.b, r); }
  const z = split(m, (x, y, z, s) => ry(620) - s); let r = z.a;
  { const c = split(r, (x, y, z) => z - 803); let q = c.a; for (const d of [14, 10, 6, 2, -3]) q = cutAt(q, (x, y, z, s) => LID(s, z) - d); r = merge(q, c.b); }
  for (const d of [0, 2, 4, 6.5, 9, 11, 13]) r = cutAt(r, (x, y, z, s) => PLATE(s, z) + d);
  for (let k = 0, p = r.p; k < p.length; k += ST) { const u = p[k + 6], z = p[k + 7], n = dentNormal([p[k + 3], p[k + 4], p[k + 5]], u, z); p[k] -= dent(u, z); for (let q = 0; q < 3; q++) p[k + 3 + q] = n[q]; }
  return merge(z.b, r);
}
// Taubin smoothing over the whole grid: irons out ripples shorter than a hand's width without shrinking the form
function iron(P, rounds) {
  const nu = P.length, nv = P[0].length, at = (i, j) => (i < 0 ? [P[-i][j], -1] : i >= nu ? [P[2 * nu - 2 - i][j], -1] : [P[i][j], 1]);
  const wu = P.map((_, i) => { const a = US[Math.max(1, i)] - US[Math.max(1, i) - 1], b = US[Math.min(nu - 1, i + 1)] - US[Math.min(nu - 1, i + 1) - 1]; return b / (a + b); });
  for (let r = 0; r < rounds * 2; r++) {
    const k = r & 1 ? -.53 : .5, D = P.map((row, i) => row.map((p, j) => {
      const [a, sa] = at(i - 1, j), [b, sb] = at(i + 1, j), w = wu[i], c = row[Math.max(0, j - 1)], d = row[Math.min(nv - 1, j + 1)], ends = j === 0;
      return [0, 1, 2].map(q => { const A = q === 1 ? a[q] * sa : a[q], B = q === 1 ? b[q] * sb : b[q], u = A * w + B * (1 - w) - p[q]; return ends ? u * .5 : u * .5 + ((c[q] + d[q]) / 2 - p[q]) * .5; });
    }));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv - 1; j++) for (let q = 0; q < 3; q++) P[i][j][q] += k * D[i][j][q];
    for (const i of [0, nu - 1]) for (let j = 0; j < nv; j++) P[i][j][1] = 0;
  }
}
const SK = skin(LINES, US, { step: 16 });
iron(SK.pts, 14);
SK.pts.forEach((row, i) => { for (let j = 0; j < row.length; j++) row[j] = sculpt(row[j], US[i]); });
// surface point and outward normal at (u, z)
export const probe = (u, z) => {
  let i = 1; while (i < US.length - 1 && US[i] < u) i++;
  const a = Math.max(0, Math.min(1, (u - US[i - 1]) / (US[i] - US[i - 1]))), P = SK.pts;
  let j = 1; const zz = j => lerp(P[i - 1][j][2], P[i][j][2], a); while (j < P[0].length - 1 && zz(j) < z) j++;
  const b = Math.max(0, Math.min(1, (z - zz(j - 1)) / (zz(j) - zz(j - 1)))), g = (i, j) => P[i][j], p = [], du = [], dv = [];
  for (let k = 0; k < 3; k++) { const l = lerp(g(i - 1, j - 1)[k], g(i, j - 1)[k], a), h = lerp(g(i - 1, j)[k], g(i, j)[k], a); p.push(lerp(l, h, b)); dv.push(h - l); du.push(lerp(g(i, j - 1)[k] - g(i - 1, j - 1)[k], g(i, j)[k] - g(i - 1, j)[k], b)); }
  const n = [dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]], l = Math.hypot(...n) || 1, o = n.map(v => v / l);
  if (u <= FROM) return { p, n: o };
  const k = Math.hypot(o[0], o[1]) || 1, e = corner(u, z), w = tilted(o, u, z, corner); p[0] += o[0] / k * e; p[1] += o[1] / k * e; if (u <= ry(620)) return { p, n: w };
  p[0] -= dent(u, z); return { p, n: dentNormal(w, u, z) };
};
// a measured point -> (u, z) on the skin
export const onSkin = ([x, y, z]) => {
  const s = y < 0 ? -1 : 1, g = near(x, Math.abs(y)); let best = 1e18, u = g, prev = null, pu = 0;
  for (let q = Math.max(0, g - 160); q <= Math.min(UEND, g + 160); q += 8) { const p = probe(q, z).p; if (prev) { const ex = p[0] - prev[0], ey = p[1] - prev[1], t = Math.max(0, Math.min(1, ((x - prev[0]) * ex + (Math.abs(y) - prev[1]) * ey) / (ex * ex + ey * ey || 1))), d = (prev[0] + ex * t - x) ** 2 + (prev[1] + ey * t - Math.abs(y)) ** 2; if (d < best) { best = d; u = lerp(pu, q, t); } } prev = p; pu = q; }
  if (g < 160 && Math.abs(y) < 1) u = 0; if (g > UEND - 160 && Math.abs(y) < 1) u = UEND;
  return [s * u, z];
};
const cutOf = (pts, o) => outline(pts.map(onSkin), o);
// front fog lamp of the standard bumper: centre, half axes, how much its outer end is raised
export const FOG = { y: 499, z: 406, a: 56, b: 32, tilt: .24 };
const SCOOP = outline([[446, 437], [498, 449], [560, 461], [615, 470], [648, 465], [669, 442], [656, 414], [626, 388], [586, 370], [530, 350], [446, 350]].map(([y, z]) => [fy(y), z]), { smooth: 1 });
const scoop = (u, z) => -15 * smooth(0, 8, -SCOOP(u, z)) * smooth(fy(462), fy(596), u) * lerp(smooth(348, 408, z), 1, smooth(fy(588), fy(628), u));
const SLATS = outline([[586, 462], [638, 470], [652, 447], [646, 404], [622, 384], [590, 378], [577, 410]].map(([y, z]) => [fy(y), z]), { smooth: 1, round: 2 });
export const SHAPES = {
  lamp: cutOf(CUTS.lamp, { smooth: 1, round: 1 }), tail: outline([...CUTS.tail.map((p, i) => (i === 6 ? [...onSkin(p), 1] : onSkin(p))), ...[[220, 907], [217, 902], [293, 787.5], [299, 786.5]].map(([y, z]) => [ry(y), z])], { smooth: 1 }), dlo: outline(SIDE.dlo, { smooth: 1, round: 1 }),
  grille: (() => { const r = fair(CUTS.groove).map(onSkin); return outline([...r, ...r.slice(0, -1).reverse().map(([u, z]) => [-u, z]), [-r[0][0], 760], [r[0][0], 760]]); })(),
  intake: (() => { const r = [[0, 266], [fy(184), 270], [fy(335), 304], [fy(373), 332], [fy(411), 378], [fy(446), 431], [fy(342), 426], [fy(238), 424], [0, 424]]; return outline([...r, ...r.slice(1, -1).reverse().map(([u, z]) => [-u, z])], { round: 3 }); })(),
  fog: (() => { const c = Math.cos(FOG.tilt), k = Math.sin(FOG.tilt); return (u, z) => { const a = u - fy(FOG.y), b = z - FOG.z, p = a * c + b * k, q = b * c - a * k; return (Math.hypot(p / FOG.a, q / FOG.b) - 1) * FOG.b; }; })(),
};

// where the bulbs sit in the rear lamp: [u, z, radius]
const INSERT = outline([[UEND + 200, 200], [ry(610), 200], [ry(600), 300], [ry(560), 352], [ry(480), 366], [UEND + 200, 366]], { round: 4 });
export const TAIL = {
  stop: [5164, 855, 55, 45], pos: [5325, 850, 49, 47], rev: [5441, 848, 47, 47],          // the outer one sits where the skin turns, so it is wider in u
  amber: [[5005, 885], [5040, 891], [5102, 892], [5090, 850], [5096, 812], [4996, 805]], tip: [[4838, 800], [4898, 854], [4948, 881], [4987, 888], [4973, 846], [4971, 803]],
};
// height of the join between the bumpers and their swappable lower halves
export const JOIN = { f: hermite([0, fy(238), fy(342), fy(446), fy(500), fy(605), fy(676), fy(730), fy(789), sx(-520), sx(-398)], [424, 424, 426, 431, 473, 476, 478, 481, 486, 485, 480]), r: () => 500 };

export function buildBody(shop, hoodShop = shop, low = { front: shop, rear: shop, visor: null }) {
  let m = press(gridMesh(SK.pts, { s: US, t: (i, j, p) => p[2], symStart: true, symEnd: true }));

  // wheel arches: returned lip and a dark liner
  for (const [c, f] of [[AXLE.f, RIM.f], [AXLE.r, RIM.r]]) {
    const r = split(m, (x, y, z) => (y < 400 ? 1e3 : f(x, z))); m = r.b;
    const into = v => { const e = 2, gx = f(v[0] + e, v[2]) - f(v[0] - e, v[2]), gz = f(v[0], v[2] + e) - f(v[0], v[2] - e), l = Math.hypot(gx, gz) || 1; return [-gx / l, 0, -gz / l]; };
    shop.add('paint', walls(r.rim, () => [0, -18, 0], into));
    const well = new Mesh(), P = f.pts, n = P.length; let cx = 0, cz = 0; for (const p of P) { cx += p[0] / n; cz += p[1] / n; }
    for (let i = 0; i < n; i++) { const [x, z] = P[i], l = Math.hypot(x - cx, z - cz); for (const y of [z > 330 ? 866 : 826, 520]) well.add(x, y, z, (cx - x) / l, 0, (cz - z) / l); }
    for (let i = 0; i < n - 1; i++) well.i.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    shop.add('liner', well);
    const disc = new Mesh(); disc.add(cx, 520, cz, 0, 1, 0); for (const [x, z] of P) disc.add(x, 520, z, 0, 1, 0); for (let i = 1; i <= n; i++) disc.i.push(0, i, i % n + 1); shop.add('liner', disc);
  }

  // cut-outs
  const take = f => { const r = split(m, (x, y, z, s) => f(s, z)); m = r.b; return r; };
  // the rear lamp ends in a sharp point: give the mesh edges along that point's own axis first
  { const [tu, tz] = onSkin(CUTS.tail[6]), a = .939, b = .344, by = f => (x, y, z, s) => (Math.abs(s - tu - 20) < 60 && Math.abs(z - tz - 12) < 45 ? f(s - tu, z - tz) : 1e3); for (const f of [(p, q) => q * a - p * b, (p, q) => p * a + q * b, (p, q) => p * a + q * b - 16, (p, q) => p * a + q * b - 34]) m = cutAt(m, by(f)); }
  const lamp = take(SHAPES.lamp), tail = take(SHAPES.tail), grille = take(SHAPES.grille);
  // the lower half of each bumper is a part of its own, so a kit can replace it
  const lowF = split(m, (x, y, z, s) => (s < sx(-396) ? z - JOIN.f(s) : 1e3)); m = lowF.b;
  const lowR = split(m, (x, y, z, s) => (s > sx(3010) ? z - 500 : 1e3)); m = lowR.b;

  // front lamps: clear lens over a black housing, long bright position lamp at the outer end
  const tq = pts => pts.map(onSkin);
  shop.add('lens', shifted(lamp.a, 1));
  shop.add('lampBlack', shifted(lamp.a, 58, [1, -.2, 0])); shop.add('lampBlack', walls(lamp.rim, () => [58, -11.6, 0]));
  { const e = split(lamp.a, (x, y, z, s) => SHAPES.lamp(s, z) + 9); shop.add('gloss', shifted(e.b, -3));
    const w = outline([[840, 701], [1066, 708], [1036, 674], [832, 655]], { round: 2 }), i = split(lamp.a, (x, y, z, s) => w(s, z));
    shop.add('posPanel', shifted(i.a, -12)); shop.add('chrome', walls(i.rim, v => [-v[3] * 14, -v[4] * 14, -v[5] * 14])); }

  // rear lamps: one lens, artwork painted in (u, z), split so each bulb can light up on its own
  {
    const round = (u, z, a, b) => (s, t) => (Math.hypot((s - u) / a, (t - z) / b) - 1) * b;
    const window = outline(TAIL.amber, { round: 3 }); let r = split(tail.a, (x, y, z, s) => window(s, z)); for (const [n, sd] of [['tailAmberR', 1], ['tailAmberL', -1]]) shop.add(n, shifted(r.a, 1), sd);
    r = split(r.b, (x, y, z, s) => round(...TAIL.stop)(s, z)); shop.add('tailStop', shifted(r.a, 1));
    r = split(r.b, (x, y, z, s) => round(...TAIL.pos)(s, z)); shop.add('tailStop', shifted(r.a, 1));
    r = split(r.b, (x, y, z, s) => round(...TAIL.rev)(s, z)); shop.add('tailClear', shifted(r.a, 1)); shop.add('tailRed', shifted(r.b, 1));
    const seam = track(LIDLINE.slice(2, 7));
    const gap = shut(tail.a, (x, y, z, s) => seam(s, z), 5); shop.add('gap', shifted(gap.gap, 1.6));
  }

  // grille: body-colour V frame, then thin black bars set back behind it
  {
    const outer = fair(CUTS.groove, 26).map(p => { const [u, z] = onSkin(p); return probe(Math.max(0, u), z).p; }), n = outer.length;
    const src = fair(CUTS.opening, 4), inner = outer.map((_, i) => src[Math.round(i / (n - 1) * (src.length - 1))]);
    outer[n - 1][1] = 0; inner[n - 1] = CUTS.opening[CUTS.opening.length - 1];
    const lip = outer.map((p, i) => { const q = inner[i], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); return p.map((v, k) => v + (q[k] - v) * 3 / l); });
    shop.add('paint', strip(lip, inner, { rows: 4, bulge: 2.5, flip: true })); shop.add('gap', shifted(strip(outer, lip, { rows: 1, flip: true }), 5, [1, 0, 0]));
    shop.add('black', strip(inner, inner.map(p => [p[0] + 60, p[1] * .985, p[2]]), { rows: 1, flip: true }));
    const wide = z => { let w = 0; for (let i = 1; i < src.length; i++) { const a = src[i - 1], b = src[i]; if ((a[2] - z) * (b[2] - z) <= 0 && a[2] !== b[2]) w = Math.max(w, lerp(a[1], b[1], (z - a[2]) / (b[2] - a[2]))); } return w; };
    const face = (y, z) => -912 + 62 * (y / 330) ** 2 + (z - 560) * .12;
    for (let k = 0; k < 10; k++) {
      const z = 556 + k * 15.2, w = wide(z) - 2; if (w < 25) continue;
      const bar = []; for (let i = 0; i <= 24; i++) { const y = w * i / 24, x = face(y, z) + 14; bar.push([[x + 16, y, z + 4], [x + 2, y, z + 2.2], [x, y, z], [x + 2, y, z - 2.4], [x + 16, y, z - 1]]); }
      shop.add('grilleBar', gridMesh(bar));
    }
    const back = []; for (let i = 0; i <= 12; i++) { const y = 345 * i / 12; back.push([[face(y, 530) + 44, y, 520], [face(y, 720) + 44, y, 720]]); } shop.add('black', gridMesh(back));
  }
  {
    let f = emboss(lowF.a, scoop, [0, 2, 4, 6, 8].map(d => (u, z) => SCOOP(u, z) + d)); const cut = k => { const r = split(f, (x, y, z, s) => k(s, z)); f = r.b; return r; }, intake = cut(SHAPES.intake), fog = cut(SHAPES.fog), slats = cut(SLATS), w = low.front;
    w.add('paint', f); w.add('honeycomb', shifted(intake.a, 40, [1, 0, 0])); w.add('gap', walls(intake.rim, () => [46, 0, 0]));
    w.add('black', walls(fog.rim, v => [-v[3] * 14, -v[4] * 14, -v[5] * 14])); w.add('black', shifted(slats.a, 30, [1, -.4, 0])); w.add('paint', walls(slats.rim, () => [30, -12, 0]));
    shop.add('black', shifted(intake.a, 74, [1, 0, 0]));
  }
  // black insert at the bottom of the rear bumper; the exhaust cut-outs live in it
  { const r = split(lowR.a, (x, y, z, s) => INSERT(s, z)); low.rear.add('paint', r.b); low.rear.add('black', shifted(r.a, -7)); low.rear.add('black', walls(r.rim, v => [-v[3] * 7, -v[4] * 7, 0])); }

  // shut lines
  const gaps = []; const cut = (f, w, where) => { const r = shut(m, f, w, where); m = r.body; gaps.push(r.gap); };
  const flank = (x0, x1, z0, z1) => (x, y, z) => Math.max(x0 - x, x - x1, z0 - z, z - z1, 500 - y);
  for (const k of ['doorF', 'doorM', 'doorR']) { const t = track(fair(SIDE[k], 25)), xs = SIDE[k].map(p => p[0]); cut((x, y, z) => t(x, z), 4.2, ((lo, hi) => (x, y, z) => Math.max(lo - x, x - hi, SILL(x) - z, 500 - y))(Math.min(...xs) - 40, Math.max(...xs) + 40)); }
  cut((x, y, z) => z - SILL(x), 3.6, flank(428, 2190, 250, 380));                                                    // door bottoms
  { const t = track(tq(CUTS.bumperF)); cut((x, y, z, s) => t(s, z), 4, (x, y, z, s) => Math.max(sx(-470) - s, s - sx(-150), 560 - z, z - 720)); }
  { const t = track(tq(CUTS.bumperR)); cut((x, y, z, s) => t(s, z), 4, (x, y, z, s) => Math.max(sx(2800) - s, 600 - z, z - 800)); }
  { const t = track(fair(LIDLINE, 18)); cut((x, y, z, s) => t(s, z), 4.6, (x, y, z, s) => Math.max(ry(585) - s, 700 - z)); }
  shop.add('paint', m); for (const g of gaps) shop.add('gap', shifted(g, -5));
  { const o = outline(SIDE.fuel, { smooth: 2 }), near = split(m, (x, y, z) => Math.max(500 - y, 2790 - x, x - 3090, 740 - z)).a, r = shut(near, (x, y, z) => o(x, z), 4.2); shop.add('gap', shifted(r.gap, .8), -1); }
  // black belt moulding over the seam between door and glass
  { const a = near(470, 795), b = near(2700, 739), P = []; for (let i = 0; i <= 80; i++) { const u = lerp(a, b, i / 80), e = EDGE(u), t = Math.min(1, i / 3, (80 - i) / 3); P.push([[-3, -12], [4 * t, -10], [6 * t, -2], [3 * t, 5], [-6, 9]].map(([o, h]) => [e[0], e[1] + o, e[2] + h * (.4 + .6 * t)])); } shop.add('sash', gridMesh(P)); }

  // gap round the bonnet and the boot lid
  const seam = (u0, u1, n, w = 8, drop = 4) => {
    const g = new Mesh(); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, a = EDGE(u), b = EDGE(Math.min(UEND, u + 5)), c = EDGE(Math.max(0, u - 5)); let nx = b[1] - c[1], ny = -(b[0] - c[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; for (const k of [-1, 1]) g.add(a[0] + nx * w * k, Math.max(0, a[1] + ny * w * k), a[2] - drop, 0, 0, 1); }
    for (let i = 0; i < n; i++) { const a = i * 2; g.i.push(a, a + 1, a + 3, a, a + 3, a + 2, a, a + 3, a + 1, a, a + 2, a + 3); } return g;
  };
  const uCowl = near(262, 706), uScreen = near(3103, 614);
  shop.add('gap', seam(0, uCowl, 110)); shop.add('gap', seam(uScreen, UEND, 80));

  // ── bonnet and boot: a crowned panel between the edge line and the centre-line curve ──
  const edge = (u0, u1, n = 200) => { const a = []; for (let i = 0; i <= n; i++) a.push(EDGE(u0 + (u1 - u0) * i / n)); return a; };
  const mono = pts => { const x = [], y = [], z = []; for (const p of pts) if (!x.length || p[0] > x[x.length - 1] + .05) { x.push(p[0]); y.push(p[1]); z.push(p[2]); } const at = v => q => { let i = 1; while (i < x.length - 1 && q > x[i]) i++; const t = Math.max(0, Math.min(1, (q - x[i - 1]) / (x[i] - x[i - 1]))); return v[i - 1] + (v[i] - v[i - 1]) * t; }; return { Y: at(y), Z: at(z), x0: x[0], x1: x[x.length - 1] }; };
  // Panel with a smooth main surface H(x, y) that rolls off towards its measured edges. Each edge knows its
  // plan curve, its height and how far in the roll-off reaches; what is left over is faded out near the rim.
  const sheet = (H, edges, rim, near = 45) => {
    const raw = (x, y) => { let q = 0; for (const e of edges) { const s = e.along === 'y' ? y : x, d = Math.max(0, e.along === 'y' ? (x - e.f(s)) * e.dir / Math.hypot(1, e.df(s)) : (e.f(s) - y) / Math.hypot(1, e.df(s))), v = e.along === 'y' ? H(e.f(s), s) - e.z(s) : H(s, e.f(s)) - e.z(s); q += Math.max(0, v * Math.max(0, 1 - d / e.reach) ** e.pow) ** 4; } return H(x, y) - q ** .25; };
    const miss = rim.map(p => p[2] - raw(p[0], p[1])), n = miss.length, err = miss.map((_, i) => { let q = 0, w = 0; for (let k = -12; k <= 12; k++) { const g = Math.exp(-k * k / 40); q += g * miss[Math.max(0, Math.min(n - 1, i + k))]; w += g; } return q / w; });
    // leftover error, averaged over the nearby rim so it dies away without a ridge
    return (x, y) => { let best = 1e18, a = 0, w = 0; for (let i = 0; i < rim.length; i++) { const d = (rim[i][0] - x) ** 2 + (rim[i][1] - y) ** 2, k = 1 / (d + 9) ** 2; a += err[i] * k; w += k; if (d < best) best = d; } return raw(x, y) + a / w * Math.exp(-best / (near * near)); };
  };
  const side = (along, pts, z, reach, pow, dir = 1) => { const f = hermite(pts.map(p => p[0]), pts.map(p => p[1])), h = hermite(z.map(p => p[0]), z.map(p => p[1])); return { along, f, z: h, reach, pow, dir, df: s => (f(s + 4) - f(s - 4)) / 8 }; };
  const cap = (e, f, xs, nT) => gridMesh(xs.map(x => { const Y = Math.max(0, e.Y(x) - 2.5), r = []; for (let j = 0; j <= nT; j++) { const y = Y * (1 - (j / nT) ** 1.15); r.push([x, y, f(x, y)]); } return r; }), { s: xs, t: (i, j, p) => p[1] });
  const xsFrom = (a, b, n, k0 = 2, k1 = 1) => Array.from({ length: n + 1 }, (_, i) => { let t = i / n; if (k0 > 1) t = Math.pow(t, k0); if (k1 > 1) t = 1 - Math.pow(1 - t, k1); return a + (b - a) * t; });
  const centre = pts => { const f = hermite(pts.map(p => p[0]), pts.map(p => p[1])); return x => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const g = Math.exp(-k * k / 5); s += g * f(x + k * 14); w += g; } return s / w; }; };
  const cowl = hermite(COWL.map(p => p[0]), COWL.map(p => p[1]));
  let hoodAt, bootAt;
  {
    const rim = edge(0, near(262, 706), 260), e = mono(edge(0, near(262, 706) + 60)), top = centre(HOOD);
    const H = (x, y) => top(x) - 24 * (y / 700) ** 2;
    const f0 = sheet(H, [
      side('y', [[-60, -879], [0, -885], [88, -871], [170, -852], [250, -833], [370, -797], [415, -776], [507, -733], [603, -692], [760, -624]], [[-60, 711], [0, 712], [88, 710], [170, 707], [250, 704], [370, 703], [415, 705], [507, 713], [603, 722], [760, 738]], 300, 1.9),
      side('x', [[-960, 588], [-760, 619], [-664, 633], [-606, 641], [-518, 653], [-421, 667], [-316, 681], [-204, 691], [-88, 698], [30, 703], [150, 706], [330, 707]], [[-960, 660], [-760, 705], [-664, 737], [-606, 765], [-518, 796], [-421, 822], [-316, 844], [-204, 863], [-88, 883], [30, 904], [150, 924], [330, 952]], 230, 2),
    ], rim);
    // the two creases that run back from the grille corners
    const f = (x, y) => { const yc = lerp(398, 585, smooth(-840, 60, x)), on = smooth(-862, -770, x) * smooth(250, 60, x), d = e.Y(Math.min(x, 262)) - Math.abs(y); return f0(x, Math.abs(y)) + on * 5 * smooth(yc + 46, yc - 10, Math.abs(y)) * smooth(0, 40, d); };
    hoodAt = (x, y) => [x, y, f(x, y)];
    let h = cap(e, f, xsFrom(e.x0, 300, 84, 1.8), 46);
    const r = split(h, (x, y) => x - cowl(y)); h = r.a;
    hoodShop.add('paintHood', h); hoodShop.add('paintHood', walls(r.rim, () => [5, 0, -14])); hoodShop.add('hoodUnder', inside(h, 16));
    // black scuttle between bonnet and glass
    const pts = []; for (let i = 0; i <= 40; i++) { const y = 735 * i / 40, x0 = cowl(Math.min(y, 740)) - 60, x1 = hermiteBase(y) + 16; pts.push([0, .35, .7, 1].map(t => { const x = lerp(x0, x1, t); return [x, y, f(Math.min(x, 262), Math.min(y, e.Y(Math.min(x, 262)) - 3)) - 15 - 6 * t]; })); }
    shop.add('black', gridMesh(pts, { flip: true }));
  }
  {
    const rim = edge(uScreen, UEND, 200), e = mono(edge(uScreen - 60, UEND, 220)), top = centre(BOOT);
    const f0 = sheet((x, y) => top(x) - 26 * (y / 590) ** 2, [
      side('y', [[-60, 3636], [0, 3637], [126, 3630], [295, 3618], [440, 3604], [530, 3582], [640, 3560]], [[-60, 1068], [0, 1068], [126, 1062], [295, 1057], [440, 1055], [530, 1040], [640, 1010]], 90, 2, -1),
      side('x', [[3000, 634], [3103, 614], [3200, 600], [3300, 585], [3420, 568], [3510, 557], [3660, 538]], [[3000, 1092], [3103, 1084], [3200, 1074], [3300, 1062], [3420, 1049], [3510, 1040], [3660, 1024]], 200, 2),
    ], rim, 34);
    const f = (x, y) => f0(x, Math.abs(y)) + 4 * smooth(3536, 3616, x + Math.abs(y) * .05) * smooth(560, 500, Math.abs(y)) * smooth(3640, 3628, x + Math.abs(y) * .05);
    const b = cap(e, f, xsFrom(e.x0, e.x1, 66, 1, 2.2), 40);
    shop.add('paint', split(b, (x, y) => rearBase(Math.min(y, 612)) + 10 - x).a);
    bootAt = (x, y) => f(x, y);
  }

  // ── glasshouse ──
  const { ck, WS, W, uOf } = CAB; let c = gridMesh(ck.pts, { s: WS, t: (i, j) => ck.vs[j], symStart: true, symEnd: true });
  const vG = ck.vk;
  // carry the wing's light across the join at the pillar feet
  blend(m, c, vG);
  const inF = CAB.front, inR = CAB.rear, cutc = f => { const r = split(c, f); c = r.b; return r; };
  const wf = cutc((x, y, z, s, t) => (s > W[5] ? 1e3 : inF(s, z))), wr = cutc((x, y, z, s, t) => (s < W[8] ? 1e3 : inR(s, z)));
  const sg = cutc((x, y, z) => SHAPES.dlo(x, z));
  for (const [g, mat, f] of [[wf, 'glassF', inF], [wr, 'glassR', inR]]) { const b = split(g.a, (x, y, z, s) => f(s, z) + 24); shop.add(mat, b.a); shop.add('ceramic', b.b); shop.add('gap', walls(g.rim, v => [-v[3] * 6, -v[4] * 6, -v[5] * 6])); }
  // side glass: black surround, B-pillar, quarter divider, mirror sail
  {
    if (low.visor) {
      const line = (pts, dir) => { const f = hermite(pts.map(p => p[0]), pts.map(p => p[1])); return (x, z) => (x < pts[0][0] || x > pts[pts.length - 1][0] ? 1e3 : f(x) - z); };
      const vf = line([[700, 1060], [790, 1068], [877, 1100], [1105, 1248], [1240, 1290], [1370, 1306], [1700, 1318]]), vr = line([[1716, 1306], [1788, 1303], [2025, 1291], [2281, 1274], [2438, 1250], [2540, 1200], [2590, 1150]]);
      const v = split(sg.a, (x, y, z) => Math.min(vf(x, z), vr(x, z))); low.visor.add('visor', shifted(v.a, 13)); low.visor.add('visor', walls(v.rim, q => [q[3] * 13, q[4] * 13, q[5] * 13]));
    }
    let g = split(sg.a, (x, y, z) => SHAPES.dlo(x, z) + 15); shop.add('sash', shifted(g.b, 2)); shop.add('sash', walls(sg.rim, v => [-v[3] * 6, -v[4] * 6, -v[5] * 6]));
    let r = shut(g.a, (x, y, z) => x - (1685 + (z - 1004) * .077), 155); shop.add('gloss', shifted(r.gap, 1.5));
    r = shut(r.body, (x, y, z) => x - (2414 + (z - 1037) * .127), 22); shop.add('gloss', shifted(r.gap, 2));
    r = split(r.body, (x, y, z) => x - (606 - (z - 920) * .02)); shop.add('sash', shifted(r.a, 2));
    const back = split(r.b, (x, y, z) => x - 1685); shop.add('glassS', back.a); shop.add('glassB', back.b);
  }
  // black mouldings in the roof ditch
  { const r = split(c, (x, y, z, s, t) => t - (vG[5] - 21)); const roofEdge = split(r.b, (x, y, z, s, t) => Math.max(W[4] + 6 - s, s - W[10] + 14)); shop.add('sash', shifted(roofEdge.a, -1.5)); shop.add('paint', roofEdge.b); c = r.a; }
  shop.add('paint', c); shop.add('headliner', inside(c, 24));
  {
    const L = CAB.lines[5], pts = []; for (let i = 0; i <= 260; i++) pts.push(L(CAB.end * i / 260)); const e = mono(pts), top = centre(ROOF), pick = (a, b, k) => pts.filter((p, i) => p[0] >= a && p[0] <= b && i % k === 0);
    const cf = pts.filter((p, i) => i % 6 === 0 && p[1] < 500 && p[0] < 1100), cr = pts.filter((p, i) => i % 6 === 0 && p[1] < 440 && p[0] > 2500).reverse(), sd = pick(1110, 2470, 5);
    const ext = (q, a, b) => [[a, q[0][1] + (a - q[0][0]) * .25], ...q, [b, q[q.length - 1][1] - (b - q[q.length - 1][0]) * .25]];
    const f = sheet((x, y) => top(x) - 24 * (y / 545) ** 2, [
      side('y', [[-60, cf[0][0]], ...cf.map(p => [Math.max(p[1], 0), p[0]]), [640, 1100]], [[-60, cf[0][2]], ...cf.map(p => [Math.max(p[1], 0), p[2]]), [640, 1330]], 130, 2),
      side('y', [[-60, cr[0][0]], ...cr.map(p => [Math.max(p[1], 0), p[0]]), [640, 2500]], [[-60, cr[0][2]], ...cr.map(p => [Math.max(p[1], 0), p[2]]), [640, 1345]], 130, 2, -1),
      side('x', ext(sd.map(p => [p[0], p[1]]), 900, 2650), ext(sd.map(p => [p[0], p[2]]), 900, 2650), 120, 2),
    ], pts, 40);
    const xs = Array.from({ length: 65 }, (_, i) => e.x0 + (e.x1 - e.x0) * (.5 - .5 * Math.cos(Math.PI * i / 64)));
    const roof = cap(e, f, xs, 30); shop.add('paint', roof); shop.add('headliner', inside(roof, 30));
  }

  // floor and a dark inner box so nothing shows daylight
  { const f = new Mesh(); const q = (x0, x1, y, z, nz) => { const i = f.add(x0, 0, z, 0, 0, nz); f.add(x1, 0, z, 0, 0, nz); f.add(x1, y, z, 0, 0, nz); f.add(x0, y, z, 0, 0, nz); f.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    q(-850, -430, 540, 205, -1); q(-430, 410, 520, 205, -1); q(410, 2240, 826, 196, -1); q(2240, 3050, 520, 215, -1); q(3050, 3560, 540, 240, -1); shop.add('liner', f); }
  // point on the windscreen, f = 0 at its base, 1 about 145 mm further up
  const glassAt = (y, f) => { const s = Math.abs(y); let a = 0, b = W[4]; for (let i = 0; i < 24; i++) { const w = (a + b) / 2; if (CAB.lines[0](w)[1] < s) a = w; else b = w; } const p = CAB.lines[0](a), q = CAB.lines[1](a); return [lerp(p[0], q[0], f), Math.sign(y) * lerp(p[1], q[1], f), lerp(p[2], q[2], f)]; };
  return { probe, hoodAt, bootAt, glassAt };
}

// ── glasshouse skin ────────────────────────────────────────────────────────────
const CAB = (() => {
  const mid = CABIN.map(r => r[2]), W = [0]; for (let i = 1; i < mid.length; i++) W.push(W[i - 1] + Math.hypot(...mid[i].map((v, k) => v - mid[i - 1][k])));
  const end = W[W.length - 1], sig = [15, 20, 24, 24, 20, 14];
  const lines = CABIN[0].map((_, k) => feature(CABIN.map((r, i) => [W[i], ...r[k]]), end, sig[k]));
  // the waist of the glasshouse is the edge line of the body, so the two skins share one seam
  const U = CABIN.map(r => near(r[0][0], r[0][1])), a = 4, b = 10, uOf = hermite(W.slice(a, b + 1), U.slice(a, b + 1)), own = lines[0];
  lines[0] = w => { if (w <= W[a] || w >= W[b]) { const t = w <= W[a] ? Math.max(0, 1 - (W[a] - w) / 30) : Math.max(0, 1 - (w - W[b]) / 30), p = own(w), q = EDGE(uOf(w <= W[a] ? W[a] : W[b])), o = own(w <= W[a] ? W[a] : W[b]); return p.map((v, i) => v + (q[i] - o[i]) * t); } return EDGE(uOf(w)); };
  const WS = []; { const gap = w => (Math.min(Math.abs(w - W[4]), Math.abs(w - W[10])) < 170 ? 13 : w < W[4] || w > W[10] ? 40 : 30); for (let w = 0; w < end - 8; w += gap(w)) WS.push(w); WS.push(end); }
  const ck = skin(lines, WS, { step: 17 });
  // a measured point -> (w, z) on this skin
  const on = ([x, y, z], w0, w1) => { let best = 1e18, w = w0; for (let i = 0; i < WS.length; i++) { if (WS[i] < w0 || WS[i] > w1) continue; const c = ck.pts[i]; let j = 1; while (j < c.length - 1 && c[j][2] < z) j++; const t = Math.max(0, Math.min(1, (z - c[j - 1][2]) / (c[j][2] - c[j - 1][2] || 1))), dx = lerp(c[j - 1][0], c[j][0], t) - x, dy = lerp(c[j - 1][1], c[j][1], t) - y, d = dx * dx + dy * dy; if (d < best) { best = d; w = WS[i]; } } return [w, z]; };
  // screens: side edge measured on the pillars, top edge a finger's width below the roof
  const sideF = [[262, 706, 936], [373, 704, 979], [478, 691, 1035], [586, 672, 1097], [700, 649, 1160], [818, 623, 1222], [939, 592, 1281], [1030, 568, 1322]].map(p => on(p, W[2], W[5]));
  const front = outline([[-400, 900], ...sideF, [W[3], 1330], [W[2], 1344], [W[1], 1352], [0, 1355], [-400, 1355]].map(p => p), { round: 0 });
  const sideR = [[2540, 512, 1346], [2583, 545, 1308], [2655, 559, 1273], [2729, 575, 1238], [2803, 587, 1203], [2878, 598, 1167], [2951, 606, 1131], [3024, 612, 1102], [3080, 614, 1088]].map(p => on(p, W[8], W[11]));
  const rear = outline([...sideR, [W[10] + 10, 1040], [end + 400, 1040], [end + 400, 1379], [end, 1379], [W[12], 1374], [W[11], 1364]], { round: 0 });
  return { ck, WS, W, uOf, end, lines, front, rear };
})();
const hermiteBase = y => { const r = CABIN.slice(0, 5).map(q => q[0]); return hermite(r.map(q => q[1]), r.map(q => q[0]))(Math.min(y, 706)); };
const rearBase = y => { const r = CABIN.slice(10).map(q => q[0]).reverse(); return hermite(r.map(q => q[1]), r.map(q => q[0]))(y); };

// average the normals of the two skins along their shared seam and fade the change out over 90 mm
function blend(low, high, vG) {
  const top = SK.pts[0].length - 1, nAt = (P, i, j, f) => { const a = P[Math.max(0, i - 1)][j], b = P[Math.min(P.length - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(P[i].length - 1, j + 1)], u = b.map((v, k) => v - a[k]), v = d.map((q, k) => q - c[k]), n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1; return n.map(q => q / l); };
  const lo = [], hi = []; US.forEach((u, i) => { const p = SK.pts[i][top]; if (p[0] > 200 && p[0] < 3200) lo.push([p[0], nAt(SK.pts, i, top)]); });
  CAB.WS.forEach((w, i) => { const p = CAB.ck.pts[i][0]; if (w >= CAB.W[4] && w <= CAB.W[10]) hi.push([p[0], nAt(CAB.ck.pts, i, 0)]); });
  const get = (A, x) => { let i = 1; while (i < A.length - 1 && A[i][0] < x) i++; const t = Math.max(0, Math.min(1, (x - A[i - 1][0]) / (A[i][0] - A[i - 1][0] || 1))); return A[i - 1][1].map((v, k) => lerp(v, A[i][1][k], t)); };
  const fix = (m, dist) => { for (let k = 0; k < m.p.length; k += ST) { const x = m.p[k], y = m.p[k + 1]; if (x < 235 || x > 3130 || y < 560) continue; const d = dist(k); if (d > 90 || d < 0) continue; const a = get(lo, x), b = get(hi, x), w = (1 - d / 90) ** 2; const n = [0, 1, 2].map(q => lerp(m.p[k + 3 + q], (a[q] + b[q]) / 2, w)), l = Math.hypot(...n) || 1; for (let q = 0; q < 3; q++) m.p[k + 3 + q] = n[q] / l; } };
  fix(low, k => { const u = m2u(low.p[k], low.p[k + 1]), e = EDGE(u); return Math.hypot(e[0] - low.p[k], e[1] - low.p[k + 1], e[2] - low.p[k + 2]) * (low.p[k + 2] < 800 ? 9 : 1); });
  fix(high, k => high.p[k + 7]);
}
const m2u = (x, y) => near(x, y);
