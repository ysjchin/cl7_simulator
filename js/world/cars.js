// Everyday Hong Kong vehicles, kept simple: a few hundred triangles each, painted per vertex. Nose towards -z.
import * as THREE from '../../vendor/three/three.module.min.js';
import { lam, basic, merge, tint } from './build.js';
import { halo } from './night.js';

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
  // urban taxis are red under silver, New Territories taxis green under white
  taxi: () => ({ body: saloon('#b51f1c', '#b9bdbd', true), y: .72, x: .64, z: 2.31 }), greentaxi: () => ({ body: saloon('#1d7a43', '#e9ebe6', true), y: .72, x: .64, z: 2.31 }),
  saloon: () => ({ body: saloon('#ffffff'), y: .72, x: .64, z: 2.31 }),
  van: () => ({ body: [slab([[-2.38, .32], [-2.40, .90], [-2.16, 1.18], [2.36, 1.22], [2.40, .32]], 1.70, '#e4e5e1'), slab([[-2.16, 1.16], [-1.56, 2.02], [2.30, 2.06], [2.36, 1.20]], 1.66, '#e4e5e1', .08), slab([[-2.10, 1.24], [-1.60, 1.94], [-1.45, 1.94], [-1.45, 1.24]], 1.60, GLASS, .06), box(1.69, .52, 1.10, GLASS, 0, 1.58, -.72), box(1.2, .50, .04, GLASS, 0, 1.60, 2.34), ...wheels(1.7, [-1.55, 1.35])], y: .80, x: .70, z: 2.41 }),
  minibus: () => ({ body: [slab([[-3.48, .38], [-3.50, 1.25], [-3.18, 2.52], [3.42, 2.60], [3.50, .38]], 2.02, '#ece4c8', .03), slab([[-3.20, 2.44], [-3.05, 2.72], [3.36, 2.76], [3.44, 2.44]], 1.96, '#1c7a4a', .06), box(2.03, .66, 5.5, GLASS, 0, 1.80, .35), slab([[-3.47, 1.34], [-3.20, 2.36], [-3.02, 2.36], [-3.02, 1.34]], 1.84, GLASS, .02), box(1.5, .7, .04, GLASS, 0, 1.85, 3.48), ...wheels(2.02, [-2.2, 1.95], .38)], y: .82, x: .82, z: 3.51 }),
  bus: () => ({ body: [slab([[-5.68, .32], [-5.70, 4.1], [-5.5, 4.36], [5.62, 4.38], [5.70, .32]], 2.48, '#ffffff', .01), ...wheels(2.48, [-3.3, 2.9], .48)], lit: [box(2.50, .92, 9.9, '#ffe9bd', 0, 1.72, -.1, 0), box(2.50, .88, 10.7, '#ffe9bd', 0, 3.42, 0, 0), box(2.1, 1.1, .04, '#cfd8d6', 0, 3.4, S(5.71), 0), box(2.1, 1.25, .04, '#aeb8b6', 0, 1.75, S(5.71), 0), box(1.5, .34, .05, '#ffb92e', 0, 2.62, S(5.71), 0), box(1.7, .7, .04, '#ffe9bd', 0, 3.4, 5.71, 0)], y: .95, x: .98, z: 5.71 }),
  lorry: () => ({ body: [slab([[-4.08, .45], [-4.10, 1.5], [-3.86, 2.42], [-2.45, 2.50], [-2.40, .45]], 2.16, '#2f5f8c', .03), slab([[-4.09, 1.52], [-3.88, 2.30], [-3.70, 2.30], [-3.70, 1.52]], 1.98, GLASS, .02), box(2.30, 2.35, 6.2, '#d8dad6', 0, 2.25, 1.0, .06), box(1.0, .3, 6.6, '#24282a', 0, .72, .7), ...wheels(2.2, [-3.0, 2.2], .46)], y: .98, x: .88, z: 4.11 }),
  // tractor and a forty-foot box, on their way to or from the port
  truck: () => ({ body: [slab([[-7.86, .55], [-7.90, 1.7], [-7.72, 2.96], [-5.75, 3.02], [-5.70, .55]], 2.42, '#ffffff', .02), slab([[-7.89, 1.82], [-7.76, 2.72], [-7.58, 2.72], [-7.58, 1.82]], 2.2, GLASS, .01), box(2.43, .62, .9, GLASS, 0, 2.26, -7.05), box(2.44, 2.60, 12.19, '#f1f1ee', 0, 2.72, 1.72, .06), ...Array.from({ length: 23 }, (_, i) => box(2.47, 2.42, .06, '#c9cac6', 0, 2.72, -4.1 + i * .53, .02)), box(1.0, .34, 13.2, '#24282a', 0, 1.18, 1.0), ...wheels(2.44, [-7.0, -3.9, -2.6], .50), ...wheels(2.44, [5.3, 6.6], .50)], y: 1.02, x: 1.0, z: 7.92 }),
};
const PAINT = { saloon: ['#e9eae6', '#1b1d20', '#9aa0a4', '#6b7277', '#27405f', '#7c2320', '#c9ccc8'], bus: ['#b8231f', '#b8231f', '#d9b36a'], truck: ['#2f5b8c', '#8c2f26', '#2d6b52', '#b9bdbf', '#c46a26'] };

// draws a Traffic list. Far off after dark a vehicle is only its lamps, so those are soft points of light;
// by day they come on in the tunnels, and for braking and changing lanes at any time
export class Fleet {
  constructor(cars, night = false) {
    this.group = new THREE.Group(); this.cars = cars; this.night = night; this.t = 0; const kinds = [...new Set(cars.map(c => c.kind))], bodyM = lam({ vertexColors: true }), litM = basic({ vertexColors: true }); this.sets = [];
    for (const k of kinds) { const list = cars.filter(c => c.kind === k), b = BUILD[k](), geo = merge(b.body), n = list.length, mk = (g, m) => { const x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; this.group.add(x); return x; };
      const lamps = f => [-1, 1].map(s => box(.24, .13, .06, f ? '#fff6e0' : '#ff2a1c', s * b.x, b.y, f ? -b.z : b.z, 0)), parts = [mk(geo, bodyM), mk(merge([...lamps(1), ...lamps(0), ...(b.lit || [])]), litM)];
      list.forEach((c, i) => { c.tone = new THREE.Color(PAINT[k] ? PAINT[k][Math.floor(c.shade * PAINT[k].length)] : '#ffffff'); c.dull = 1; parts[0].setColorAt(i, c.tone); }); this.sets.push({ list, parts, b }); }
    const pts = (n, colour, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: halo(), color: colour, size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.frustumCulled = false; p.renderOrder = 5; this.group.add(p); return p; };
    this.heads = pts(cars.length * 2, '#fff0cf', 1.7); this.tails = pts(cars.length * 2, '#ff3a26', .95); this.stops = pts(cars.length * 2, '#ff2414', 1.5); this.blink = pts(cars.length * 2, '#ffa02a', 1.2);
  }
  // course: js/world/course.js; map: js/world/maps.js
  update(course, map, dt = 1 / 60) {
    const o = this.o ||= {}, M = this.M ||= new THREE.Matrix4(), e = this.e ||= new THREE.Euler(0, 0, 0, 'YXZ'), q = this.q ||= new THREE.Quaternion(), p = this.p ||= new THREE.Vector3(), one = this.one ||= new THREE.Vector3(1, 1, 1), tone = this.tone ||= new THREE.Color(), pos = P => P.geometry.attributes.position, H = pos(this.heads), T = pos(this.tails), B = pos(this.stops), I = pos(this.blink); let k = 0; this.t += dt; const flash = this.t % .7 < .36;
    for (const { list, parts, b } of this.sets) { list.forEach((c, i) => {
      const under = c.dir > 0 ? map.tunnel(c.s) : map.oTunnel(c.s), lamps = this.night || under, stop = c.a < -1.2, side = Math.abs(c.dd) > .25 && flash ? Math.sign(c.dd) * c.dir : 0, dull = under ? .62 : 1; if (dull !== c.dull) { c.dull = dull; parts[0].setColorAt(i, tone.copy(c.tone).multiplyScalar(dull)); parts[0].instanceColor.needsUpdate = true; }
      course.road.at(c.s, c.d, o); const yaw = o.yaw + (c.dir < 0 ? Math.PI : 0) - (c.dd || 0) * .045 * c.dir; e.set(Math.atan(o.g) * c.dir - (c.a || 0) * .004, yaw, 0); q.setFromEuler(e); M.compose(p.set(o.x, o.y + course.rise(c.s, c.d, o.b), o.z), q, one); for (const m of parts) m.setMatrixAt(i, M);
      const spot = (A, on, f, z) => { if (on) { p.set(f * b.x, b.y, z).applyMatrix4(M); A.setXYZ(k, p.x, p.y, p.z); } else A.setXYZ(k, 0, -9999, 0); }; for (const f of [-1, 1]) { spot(H, lamps, f, -b.z - .1); spot(T, lamps, f, b.z + .1); spot(B, stop, f, b.z + .12); spot(I, side === f, f, b.z + .14); k++; }
    }); for (const m of parts) m.instanceMatrix.needsUpdate = true; }
    for (const A of [H, T, B, I]) A.needsUpdate = true;
  }
}
