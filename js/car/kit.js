// Helpers for everything that is bolted to the body: simple solids, lofts and placement.
// Car space, metres: x to the right, y up, z rearward, origin on the ground under the front axle.
import * as THREE from '../../vendor/three/three.module.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const D = (x, y, z) => V(y / 1000, z / 1000, x / 1000);           // design mm (x rearward, y out, z up) -> car space
export const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

// matrix with origin p, +z along n, +y as close to `up` as it gets
export function facing(p, n, up = V(0, 1, 0)) {
  const z = n.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p);
}
export const place = (p, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : s);

// add a geometry; both = true adds the mirrored twin on the left side as well
export function add(shop, mat, geo, m = new THREE.Matrix4(), both = false) {
  if (both) shop.geo(mat, geo.clone(), MIRROR.clone().multiply(m));
  shop.geo(mat, geo, m);
}

// box with rounded edges
export function rbox(w, h, d, r = .01, n = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.BoxGeometry(w, h, d, 2 * n + 1, 2 * n + 1, 2 * n + 1), P = g.attributes.position, N = g.attributes.normal, S = [w / 2, h / 2, d / 2];
  const k = 2 * n + 1, snap = (v, s) => { const i = Math.round((v / s + 1) / 2 * k), a = i <= n ? i / n : (k - i) / n, side = i <= n ? -1 : 1; return [side * (s - r), side * (1 - a) * Math.min(1, 1)]; };
  for (let i = 0; i < P.count; i++) {
    const v = [P.getX(i), P.getY(i), P.getZ(i)], c = [], e = [];
    for (let a = 0; a < 3; a++) { const [q, t] = snap(v[a], S[a]); c.push(q); e.push(Math.sin(t * Math.PI / 2)); }
    let ax = [Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))].indexOf(1); if (ax < 0) ax = 0;
    e[ax] = Math.sign(v[ax]); const o = [0, 1, 2].filter(a => a !== ax); for (const a of o) e[a] = Math.tan(Math.asin(Math.max(-1, Math.min(1, e[a]))) / 2) || 0;
    const l = Math.hypot(...e); P.setXYZ(i, c[0] + e[0] / l * r, c[1] + e[1] / l * r, c[2] + e[2] / l * r); N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l);
  }
  return g;
}
export const cyl = (r, h, seg = 24, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, seg, 1, open);
export const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
export const ring = (R, r, a = 40, b = 10) => new THREE.TorusGeometry(R, r, b, a);
export const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
export const tube = (pts, r, seg = 40, rad = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, rad, closed);
// flat outline pushed out along z with a bevel, [x, y] in metres
export function slab(pts, depth, bevel = 0, holes = [], n = 2) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-5, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: n, curveSegments: 6 });
  g.translate(0, 0, bevel); return g;
}
// round the corners of a polygon
export function rounded(pts, r, n = 5) {
  const out = [], N = pts.length;
  for (let i = 0; i < N; i++) {
    const p = pts[i], a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], rr = Array.isArray(r) ? r[i] : r;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), d = Math.min(rr, la * .48, lb * .48);
    const A = [p[0] + (a[0] - p[0]) / la * d, p[1] + (a[1] - p[1]) / la * d], B = [p[0] + (b[0] - p[0]) / lb * d, p[1] + (b[1] - p[1]) / lb * d];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  }
  return out;
}

// Loft through sections (arrays of Vector3, same count). Smooth along the length; across the
// section edges stay crisp unless `soft`.
export function loft(sections, { closed = true, soft = false, caps = false } = {}) {
  const n = sections.length, k = sections[0].length, e = closed ? k : k - 1, pos = [], nor = [], idx = [], a = V(), b = V(), c = V();
  if (soft) {
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
      const s = sections[i], jm = closed ? (j + k - 1) % k : Math.max(0, j - 1), jp = closed ? (j + 1) % k : Math.min(k - 1, j + 1);
      a.copy(s[jp]).sub(s[jm]); b.copy(sections[Math.min(n - 1, i + 1)][j]).sub(sections[Math.max(0, i - 1)][j]); c.crossVectors(a, b).normalize();
      pos.push(...s[j].toArray()); nor.push(...c.toArray());
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < e; j++) { const A = i * k + j, B = i * k + (j + 1) % k, C = A + k, E = B + k; idx.push(A, B, E, A, E, C); }
  } else for (let j = 0; j < e; j++) {
    const o = pos.length / 3, q = (j + 1) % k;
    for (let i = 0; i < n; i++) {
      const s = sections[i], p = sections[Math.max(0, i - 1)], r = sections[Math.min(n - 1, i + 1)];
      a.copy(s[q]).sub(s[j]); b.copy(r[j]).sub(p[j]).add(r[q]).sub(p[q]); c.crossVectors(a, b).normalize();
      pos.push(...s[j].toArray(), ...s[q].toArray()); nor.push(...c.toArray(), ...c.toArray());
    }
    for (let i = 0; i < n - 1; i++) { const A = o + i * 2; idx.push(A, A + 1, A + 3, A, A + 3, A + 2); }
  }
  if (caps) for (const [s, d] of [[sections[0], -1], [sections[n - 1], 1]]) {
    const o = pos.length / 3, m = V(); for (const p of s) m.add(p); m.divideScalar(k);
    a.copy(s[0]).sub(m); b.copy(s[Math.max(1, Math.floor(k / 4))]).sub(m); c.crossVectors(a, b).normalize().multiplyScalar(d);
    pos.push(...m.toArray()); nor.push(...c.toArray()); for (const p of s) { pos.push(...p.toArray()); nor.push(...c.toArray()); }
    for (let j = 0; j < k; j++) { const A = o + 1 + j, B = o + 1 + (j + 1) % k; if (d > 0) idx.push(o, A, B); else idx.push(o, B, A); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}
export { V };
