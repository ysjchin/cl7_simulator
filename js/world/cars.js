// Everyday Hong Kong vehicles, kept simple: a few hundred triangles each, painted per vertex. Nose towards -z.
import * as THREE from '../../vendor/three/three.module.min.js';
import { lam, basic, merge, tint } from './build.js';

const box = (w, h, d, c, x, y, z, dy = .1) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, dy);
// side outline [z, y] swept across the width; the top edge is drawn in by `lean`
function slab(pts, w, c, lean = 0) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), P = g.attributes.position, lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
  for (let i = 0; i < P.count; i++) { const z = P.getX(i), y = P.getY(i), x = P.getZ(i) - w / 2; P.setXYZ(i, -x * (1 - lean * (y - lo) / (hi - lo)), y, z); } g.computeVertexNormals(); return tint(g, c, .14);
}
const GLASS = '#1a2125', TYRE = '#15171a';
const wheels = (w, zs, r = .31, c = '#8b9094') => zs.flatMap(z => [-1, 1].flatMap(f => [tint(new THREE.CylinderGeometry(r, r, .22, 16).rotateZ(Math.PI / 2).translate(f * (w / 2 - .11), r, z), TYRE), tint(new THREE.CylinderGeometry(r * .58, r * .58, .23, 12).rotateZ(Math.PI / 2).translate(f * (w / 2 - .105), r, z), c)]));
const S = v => -v;                                                        // (nothing clever: keeps the outlines readable nose first)
function saloon(paint, roof = paint, sign) {
  const w = 1.74, out = [slab([[-2.28, .30], [-2.30, .62], [-2.10, .78], [-1.05, .93], [1.55, .96], [2.22, .92], [2.30, .60], [2.26, .30]], w, paint), slab([[-1.12, .90], [-.38, 1.42], [1.02, 1.44], [1.72, .94]], w - .06, GLASS, .16), box(1.36, .05, 1.42, roof, 0, 1.445, .32), box(1.5, .16, .05, '#23282b', 0, .52, S(2.31)), ...wheels(w, [-1.38, 1.36])];
  for (const f of [-1, 1]) out.push(box(.05, .52, .09, roof === paint ? paint : '#1b1e20', f * .80, 1.18, .30)); if (sign) out.push(box(.62, .13, .20, '#f2f0e4', 0, 1.53, -.05)); return out;
}
const BUILD = {
  taxi: () => ({ body: saloon('#b51f1c', '#b9bdbd', true), y: .72, x: .64, z: 2.31 }),
  saloon: () => ({ body: saloon('#ffffff'), y: .72, x: .64, z: 2.31 }),
  van: () => ({ body: [slab([[-2.38, .32], [-2.40, .90], [-2.16, 1.18], [2.36, 1.22], [2.40, .32]], 1.70, '#e4e5e1'), slab([[-2.16, 1.16], [-1.56, 2.02], [2.30, 2.06], [2.36, 1.20]], 1.66, '#e4e5e1', .08), slab([[-2.10, 1.24], [-1.60, 1.94], [-1.45, 1.94], [-1.45, 1.24]], 1.60, GLASS, .06), box(1.69, .52, 1.10, GLASS, 0, 1.58, -.72), box(1.2, .50, .04, GLASS, 0, 1.60, 2.34), ...wheels(1.7, [-1.55, 1.35])], y: .80, x: .70, z: 2.41 }),
  minibus: () => ({ body: [slab([[-3.48, .38], [-3.50, 1.25], [-3.18, 2.52], [3.42, 2.60], [3.50, .38]], 2.02, '#ece4c8', .03), slab([[-3.20, 2.44], [-3.05, 2.72], [3.36, 2.76], [3.44, 2.44]], 1.96, '#1c7a4a', .06), box(2.03, .66, 5.5, GLASS, 0, 1.80, .35), slab([[-3.47, 1.34], [-3.20, 2.36], [-3.02, 2.36], [-3.02, 1.34]], 1.84, GLASS, .02), box(1.5, .7, .04, GLASS, 0, 1.85, 3.48), ...wheels(2.02, [-2.2, 1.95], .38)], y: .82, x: .82, z: 3.51 }),
  bus: () => ({ body: [slab([[-5.68, .32], [-5.70, 4.1], [-5.5, 4.36], [5.62, 4.38], [5.70, .32]], 2.48, '#ffffff', .01), ...wheels(2.48, [-3.3, 2.9], .48)], lit: [box(2.50, .92, 9.9, '#ffe9bd', 0, 1.72, -.1, 0), box(2.50, .88, 10.7, '#ffe9bd', 0, 3.42, 0, 0), box(2.1, 1.1, .04, '#cfd8d6', 0, 3.4, S(5.71), 0), box(2.1, 1.25, .04, '#aeb8b6', 0, 1.75, S(5.71), 0), box(1.5, .34, .05, '#ffb92e', 0, 2.62, S(5.71), 0), box(1.7, .7, .04, '#ffe9bd', 0, 3.4, 5.71, 0)], y: .95, x: .98, z: 5.71 }),
  lorry: () => ({ body: [slab([[-4.08, .45], [-4.10, 1.5], [-3.86, 2.42], [-2.45, 2.50], [-2.40, .45]], 2.16, '#2f5f8c', .03), slab([[-4.09, 1.52], [-3.88, 2.30], [-3.70, 2.30], [-3.70, 1.52]], 1.98, GLASS, .02), box(2.30, 2.35, 6.2, '#d8dad6', 0, 2.25, 1.0, .06), box(1.0, .3, 6.6, '#24282a', 0, .72, .7), ...wheels(2.2, [-3.0, 2.2], .46)], y: .98, x: .88, z: 4.11 }),
};
const PAINT = { saloon: ['#e9eae6', '#1b1d20', '#9aa0a4', '#6b7277', '#27405f', '#7c2320', '#c9ccc8'], bus: ['#b8231f', '#b8231f', '#e2b21c'] };

// draws a Traffic list. `points` makes additive glows: far off, a vehicle at dusk is only its lamps
export class Fleet {
  constructor(cars, glowT) {
    this.group = new THREE.Group(); this.cars = cars; const kinds = [...new Set(cars.map(c => c.kind))], bodyM = lam({ vertexColors: true }), litM = basic({ vertexColors: true }), M = this.M = new THREE.Matrix4(); this.sets = []; void M;
    for (const k of kinds) { const list = cars.filter(c => c.kind === k), b = BUILD[k](), geo = merge(b.body), n = list.length, mk = (g, m) => { const x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; this.group.add(x); return x; };
      const lamps = f => [-1, 1].map(s => box(.24, .13, .06, f ? '#fff6e0' : '#ff2a1c', s * b.x, b.y, f ? -b.z : b.z, 0)), parts = [mk(geo, bodyM), mk(merge([...lamps(1), ...lamps(0), ...(b.lit || [])]), litM)];
      if (PAINT[k]) list.forEach((c, i) => parts[0].setColorAt(i, new THREE.Color(PAINT[k][Math.floor(c.shade * PAINT[k].length)]))); this.sets.push({ list, parts, b }); for (const c of list) c.lamp = b; }
    const pts = (n, colour, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glowT, color: colour, size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.frustumCulled = false; p.renderOrder = 5; this.group.add(p); return p; };
    this.heads = pts(cars.length * 2, '#fff0cf', 1.7); this.tails = pts(cars.length * 2, '#ff3a26', .95);
  }
  update(road) {
    const o = this.o ||= {}, M = this.M, e = this.e ||= new THREE.Euler(0, 0, 0, 'YXZ'), q = this.q ||= new THREE.Quaternion(), p = this.p ||= new THREE.Vector3(), one = this.one ||= new THREE.Vector3(1, 1, 1), H = this.heads.geometry.attributes.position, T = this.tails.geometry.attributes.position; let k = 0;
    for (const { list, parts, b } of this.sets) { list.forEach((c, i) => {
      road.at(c.s, c.d, o); const yaw = o.yaw + (c.dir < 0 ? Math.PI : 0) - (c.dd || 0) * .045 * c.dir; e.set(Math.atan(o.g) * c.dir - (c.a || 0) * .004, yaw, 0); q.setFromEuler(e); M.compose(p.set(o.x, o.y, o.z), q, one); for (const m of parts) m.setMatrixAt(i, M);
      for (const f of [-1, 1]) { p.set(f * b.x, b.y, -b.z - .1).applyMatrix4(M); H.setXYZ(k, p.x, p.y, p.z); p.set(f * b.x, b.y, b.z + .1).applyMatrix4(M); T.setXYZ(k++, p.x, p.y, p.z); }
    }); for (const m of parts) m.instanceMatrix.needsUpdate = true; }
    H.needsUpdate = T.needsUpdate = true;
  }
}
