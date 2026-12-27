// Small surface-modelling kit for the bodywork.
//
// The body is lofted: a handful of feature lines run round the car, a smooth skin
// is stretched over them, and lamps, glass, grille and shut lines are then cut out
// of that one skin, so every panel keeps the curvature of the body it came from.
//
// Design space is millimetres: x rearward from the front axle, y outward, z up.
import * as THREE from '../../vendor/three/three.module.min.js';

export const ST = 8;                                   // floats per vertex: position, normal, s, t

// natural cubic spline through (t[i], y[i])
export function spline(t, y) {
  const n = t.length, m = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i], p = 2 * (h0 + h1) - h0 * c[i - 1];
    c[i] = h1 / p; d[i] = (6 * ((y[i + 1] - y[i]) / h1 - (y[i] - y[i - 1]) / h0) - h0 * d[i - 1]) / p;
  }
  for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
  return x => {
    let i = 1; while (i < n - 1 && x > t[i]) i++;
    const h = t[i] - t[i - 1], a = (t[i] - x) / h, b = (x - t[i - 1]) / h;
    return a * y[i - 1] + b * y[i] + ((a * a * a - a) * m[i - 1] + (b * b * b - b) * m[i]) * h * h / 6;
  };
}
export const line = pts => {                           // [[u, x, y, z], ...] -> u => [x, y, z]
  const t = pts.map(p => p[0]), f = [1, 2, 3].map(k => spline(t, pts.map(p => p[k])));
  return u => [f[0](u), f[1](u), f[2](u)];
};
export const graph = pts => spline(pts.map(p => p[0]), pts.map(p => p[1]));   // y = f(x)

export class Mesh {
  constructor() { this.p = []; this.i = []; }
  get count() { return this.p.length / ST; }
  add(x, y, z, nx, ny, nz, s = 0, t = 0) { this.p.push(x, y, z, nx, ny, nz, s, t); return this.p.length / ST - 1; }
}

// Turn a grid of points into a mesh with smooth normals. pts[i][j] = [x,y,z]; s[i], t[j] go to uv.
export function gridMesh(pts, { s, t, flip = false, symStart = false, symEnd = false } = {}) {
  const nu = pts.length, nv = pts[0].length, m = new Mesh(), a = [0, 0, 0], b = [0, 0, 0];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const i0 = Math.max(0, i - 1), i1 = Math.min(nu - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv - 1, j + 1);
    for (let k = 0; k < 3; k++) { a[k] = pts[i1][j][k] - pts[i0][j][k]; b[k] = pts[i][j1][k] - pts[i][j0][k]; }
    if ((i === 0 && symStart) || (i === nu - 1 && symEnd)) { a[0] = 0; a[1] = (i === 0 ? 1 : -1); a[2] = 0; }
    let nx = b[1] * a[2] - b[2] * a[1], ny = b[2] * a[0] - b[0] * a[2], nz = b[0] * a[1] - b[1] * a[0];
    const l = Math.hypot(nx, ny, nz) || 1, g = flip ? -1 / l : 1 / l, p = pts[i][j];
    m.add(p[0], p[1], p[2], nx * g, ny * g, nz * g, s ? s[i] : i / (nu - 1), t ? (typeof t === 'function' ? t(i, j, p) : t[j]) : j / (nv - 1));
  }
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
    const A = i * nv + j, B = A + nv, C = B + 1, D = A + 1;
    if (flip) m.i.push(A, B, C, A, C, D); else m.i.push(A, D, C, A, C, B);
  }
  return m;
}

// Skin over feature lines. `ks[k]` is the k-th line, evaluated at each u.
export function skin(ks, us, { step = 14, vk = null, move = null } = {}) {
  const K = ks.length, P = us.map(u => ks.map(f => f(u)));
  // one spacing for the whole skin, from the average gap between neighbouring lines
  if (!vk) {
    vk = [0];
    for (let k = 1; k < K; k++) {
      let d = 0; for (const c of P) d += Math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1], c[k][2] - c[k - 1][2]);
      vk.push(vk[k - 1] + d / P.length);
    }
  }
  const vs = [];
  for (let k = 1; k < K; k++) { const n = Math.max(2, Math.round((vk[k] - vk[k - 1]) / step)); for (let j = 0; j < n; j++) vs.push(vk[k - 1] + (vk[k] - vk[k - 1]) * j / n); }
  vs.push(vk[K - 1]);
  const pts = P.map((c, i) => {
    const f = [0, 1, 2].map(a => spline(vk, c.map(q => q[a])));
    return vs.map(v => { const q = [f[0](v), f[1](v), f[2](v)]; return move ? move(q, us[i], v) : q; });
  });
  return { pts, vs, vk, P };
}

// Cut a mesh along f = 0. Returns the f < 0 part, the f >= 0 part and the cut edge.
export function split(m, f) {
  const n = m.count, p = m.p, d = new Float64Array(n), A = new Mesh(), B = new Mesh(), rim = [];
  const ma = new Int32Array(n).fill(-1), mb = new Int32Array(n).fill(-1), cut = new Map();
  let neg = 0;
  for (let k = 0; k < n; k++) { const o = k * ST; d[k] = f(p[o], p[o + 1], p[o + 2], p[o + 6], p[o + 7], p[o + 3], p[o + 4], p[o + 5]); if (d[k] < 0) neg++; }
  if (!neg) return { a: A, b: m, rim };
  const take = (M, map, k) => { if (map[k] < 0) { const o = k * ST; map[k] = M.count; for (let q = 0; q < ST; q++) M.p.push(p[o + q]); } return map[k]; };
  const edge = (i, j) => {
    const key = i < j ? i * n + j : j * n + i; let e = cut.get(key);
    if (!e) {
      const [a, b] = i < j ? [i, j] : [j, i], t = d[a] / (d[a] - d[b]), v = [];
      for (let q = 0; q < ST; q++) v.push(p[a * ST + q] + (p[b * ST + q] - p[a * ST + q]) * t);
      const l = Math.hypot(v[3], v[4], v[5]) || 1; v[3] /= l; v[4] /= l; v[5] /= l;
      e = { a: A.count, b: B.count, v }; A.p.push(...v); B.p.push(...v); cut.set(key, e);
    }
    return e;
  };
  for (let t = 0; t < m.i.length; t += 3) {
    const v = [m.i[t], m.i[t + 1], m.i[t + 2]], s = v.map(k => d[k] < 0), c = s[0] + s[1] + s[2];
    if (c === 3) { A.i.push(take(A, ma, v[0]), take(A, ma, v[1]), take(A, ma, v[2])); continue; }
    if (c === 0) { B.i.push(take(B, mb, v[0]), take(B, mb, v[1]), take(B, mb, v[2])); continue; }
    const lone = c === 1 ? s.indexOf(true) : s.indexOf(false), a = v[lone], b = v[(lone + 1) % 3], e = v[(lone + 2) % 3];
    const e1 = edge(a, b), e2 = edge(a, e);
    if (c === 1) {
      A.i.push(take(A, ma, a), e1.a, e2.a); const x = take(B, mb, b), y = take(B, mb, e); B.i.push(e1.b, x, y, e1.b, y, e2.b); rim.push([e1.v, e2.v]);
    } else {
      B.i.push(take(B, mb, a), e1.b, e2.b); const x = take(A, ma, b), y = take(A, ma, e); A.i.push(e1.a, x, y, e1.a, y, e2.a); rim.push([e2.v, e1.v]);
    }
  }
  return { a: A, b: B, rim };
}

// Walls round a hole: every cut edge swept along off(v) -> [dx,dy,dz]. `nor(v)` overrides the flat normals.
export function walls(rim, off, nor) {
  const m = new Mesh();
  for (const [a, b] of rim) {
    const oa = off(a), ob = off(b), ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
    let nx = ey * oa[2] - ez * oa[1], ny = ez * oa[0] - ex * oa[2], nz = ex * oa[1] - ey * oa[0]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const na = nor ? nor(a) : [nx, ny, nz], nb = nor ? nor(b) : na;
    const i = m.add(a[0], a[1], a[2], ...na); m.add(b[0], b[1], b[2], ...nb);
    m.add(b[0] + ob[0], b[1] + ob[1], b[2] + ob[2], ...nb); m.add(a[0] + oa[0], a[1] + oa[1], a[2] + oa[2], ...na);
    m.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  return m;
}
// Push a mesh along its normals (or a fixed direction)
export function shifted(m, d, dir) {
  const r = new Mesh(); r.i = m.i.slice(); r.p = m.p.slice();
  for (let k = 0; k < r.p.length; k += ST) for (let q = 0; q < 3; q++) r.p[k + q] += d * (dir ? dir[q] : r.p[k + 3 + q]);
  return r;
}

// ---- outlines: signed distance, negative inside ---------------------------------
export function outline(pts, { smooth = 0, round = 0 } = {}) {
  let q = pts;
  for (let k = 0; k < smooth; k++) {                    // Chaikin corner cutting; a third value in a point keeps that corner sharp
    const r = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; r.push(a[2] ? a : [a[0] * .78 + b[0] * .22, a[1] * .78 + b[1] * .22]); if (!b[2]) r.push([a[0] * .22 + b[0] * .78, a[1] * .22 + b[1] * .78]); } q = r;
  }
  const n = q.length; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const f = (x, y) => {
    const ox = Math.max(x0 - x, 0, x - x1), oy = Math.max(y0 - y, 0, y - y1);
    if (ox + oy > 60) return ox + oy;
    let d = 1e18, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = q[i], b = q[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1];
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), dx = wx - ex * t, dy = wy - ey * t; d = Math.min(d, dx * dx + dy * dy);
      const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d) - round;
  };
  f.pts = q; f.box = [x0, y0, x1, y1]; return f;
}

// ---- collect finished pieces per material, mirrored to both sides ----------------
export class Shop {
  constructor() { this.bins = new Map(); }
  bin(mat) { let b = this.bins.get(mat); if (!b) this.bins.set(mat, b = { pos: [], nor: [], uv: [], idx: [], col: null }); return b; }
  // side: 1 right, -1 left, 0 both
  add(mat, m, side = 0) {
    if (!m.i.length) return;
    if (!side) { this.add(mat, m, 1); this.add(mat, m, -1); return; }
    const b = this.bin(mat), base = b.pos.length / 3, p = m.p;
    for (let k = 0; k < p.length; k += ST) {
      b.pos.push(side * p[k + 1] / 1000, p[k + 2] / 1000, p[k] / 1000);
      b.nor.push(side * p[k + 4], p[k + 5], p[k + 3]); b.uv.push(p[k + 6] / 1000, p[k + 7] / 1000);
    }
    for (let t = 0; t < m.i.length; t += 3) if (side > 0) b.idx.push(base + m.i[t], base + m.i[t + 1], base + m.i[t + 2]); else b.idx.push(base + m.i[t], base + m.i[t + 2], base + m.i[t + 1]);
  }
  // fold in a three.js geometry that is already in car space (metres)
  geo(mat, g, matrix) {
    if (matrix) g.applyMatrix4(matrix);
    const b = this.bin(mat), base = b.pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { b.pos.push(P.getX(i), P.getY(i), P.getZ(i)); b.nor.push(N.getX(i), N.getY(i), N.getZ(i)); b.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
    if (g.attributes.color) { b.col ||= []; while (b.col.length < base * 3) b.col.push(1); for (const v of g.attributes.color.array) b.col.push(v); }
    const flip = matrix && matrix.determinant() < 0;
    if (g.index) { const I = g.index; for (let i = 0; i < I.count; i += 3) b.idx.push(base + I.getX(i), base + I.getX(i + (flip ? 2 : 1)), base + I.getX(i + (flip ? 1 : 2))); }
    else for (let i = 0; i < P.count; i += 3) b.idx.push(base + i, base + i + (flip ? 2 : 1), base + i + (flip ? 1 : 2));
  }
  build(materials, group = new THREE.Group()) {
    for (const [name, b] of this.bins) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      if (b.col) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      const mat = materials[name]; if (!mat) throw new Error('no material ' + name);
      const mesh = new THREE.Mesh(g, mat); mesh.name = name; mesh.castShadow = !mat.transparent; mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
