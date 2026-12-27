// Helpers for laying things out along a road.
import * as THREE from '../../vendor/three/three.module.min.js';

export const lam = o => new THREE.MeshLambertMaterial(o), basic = o => new THREE.MeshBasicMaterial(o);
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// sweep a cross-section along the road. section(i, s) -> [[d, dy, u, shade?], ...]; from/to in samples, whole loop if omitted
export function ribbon(road, section, { from = 0, to = road.n, vLen = 8, flip = false } = {}) {
  const pos = [], uv = [], col = [], idx = []; let k = 0;
  for (let i = from; i <= to; i++) {
    const q = ((i % road.n) + road.n) % road.n, sec = section(q, i * road.ds), nx = -road.TZ[q], nz = road.TX[q]; k = sec.length;
    for (const [d, dy, u, c = 1] of sec) { pos.push(road.X[q] + nx * d, road.Y[q] + road.B[q] * d + dy, road.Z[q] + nz * d); uv.push(u, i * road.ds / vLen); col.push(c, c, c); }
  }
  for (let i = 0; i < to - from; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + 1, c = a + k, e = c + 1; if (flip) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// runs of samples where test(i) holds, at least `min` long; closed loop
export function runs(n, test, min = 4) {
  const out = []; let a = -1; for (let i = 0; i <= n; i++) { const t = i < n && test(i); if (t && a < 0) a = i; if (!t && a >= 0) { if (i - a >= min) out.push([a, i - 1]); a = -1; } }
  if (out.length > 1 && out[0][0] === 0 && out[out.length - 1][1] === n - 1) { const l = out.pop(); out[0][0] = l[0] - n; } return out;
}
export function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { const n = g.attributes.position.count; nv += n; ni += g.index ? g.index.count : n; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3).fill(1), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let o = 0, k = 0;
  for (const g of list) { const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, n = P.count; pos.set(P.array, o * 3); nor.set(N.array, o * 3); if (U) uv.set(U.array, o * 2); if (C) col.set(C.array, o * 3); if (g.index) for (const i of g.index.array) idx[k++] = i + o; else for (let i = 0; i < n; i++) idx[k++] = i + o; o += n; g.dispose(); }
  const g = new THREE.BufferGeometry(); for (const [n, a, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.BufferAttribute(a, w)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
// one colour over a whole geometry
export function tint(g, c, dy = 0) { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = dy ? 1 + dy * g.attributes.normal.getY(i) : 1; a[i * 3] = k.r * s; a[i * 3 + 1] = k.g * s; a[i * 3 + 2] = k.b * s; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
// place: [x, y, z, yaw, sx, sy, sz, colour?]
export function instances(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  list.forEach((t, i) => { e.set(t[8] || 0, t[3] || 0, 0, 'YXZ'); q.setFromEuler(e); M.compose(p.set(t[0], t[1], t[2]), q, s.set(t[4] ?? 1, t[5] ?? 1, t[6] ?? 1)); m.setMatrixAt(i, M); if (t[7]) m.setColorAt(i, c.set(t[7])); }); m.frustumCulled = false; return m;
}
// crossed cards for a tree, base at y = 0, one unit tall; k = which of the four pictures.
// By day they take the light of the sky; `facing` turns each card to the headlamps instead
export function treeCards(k, planes = 2, facing = false) {
  const pos = [], uv = [], nor = [], idx = [], u0 = k / 4 + .002, u1 = (k + 1) / 4 - .002; let o = 0;
  for (let i = 0; i < planes; i++) { const a = i / planes * Math.PI + .3, x = Math.cos(a) * .5, z = Math.sin(a) * .5; pos.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z); uv.push(u0, 0, u1, 0, u1, 1, u0, 1); for (let q = 0; q < 4; q++) nor.push(...(facing ? [-2 * z, .25, 2 * x] : [0, 1, 0])); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); o += 4; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
