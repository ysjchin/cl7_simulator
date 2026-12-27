// What sliding tyres leave behind: black lines on the road and, when enough power goes into the rubber, smoke.
import * as THREE from '../../vendor/three/three.module.min.js';
import { canvas, texture, rng } from './paint.js';
import { smooth } from './build.js';

const SEG = 260, PUFFS = 44, WIDE = .19;
// a tuft of smoke with nothing in it that could be called an edge: a soft ball, thinned out by finer and finer clouds
const puff = () => canvas(128, 128, (g, n) => {
  const r = rng(4), cell = [4, 7, 13].map(k => ({ k, v: Array.from({ length: (k + 1) ** 2 }, () => r()) })), S = t => t * t * (3 - 2 * t), im = g.createImageData(n, n);
  const at = ({ k, v }, x, y) => { x *= k; y *= k; const i = Math.min(k - 1, x | 0), j = Math.min(k - 1, y | 0), u = S(x - i), w = S(y - j), q = (a, b) => v[b * (k + 1) + a]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / (n - 1), Y = y / (n - 1), d = Math.hypot(X - .5, Y - .5) * 2, f = at(cell[0], X, Y) * .5 + at(cell[1], X, Y) * .3 + at(cell[2], X, Y) * .2, a = Math.max(0, 1 - d * d) ** 2.2 * smooth(.18, .85, f + .28 * (1 - d)), i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.round(a * 255); im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
});
// the print of the tread: ribs with grooves between them, and stones that leave gaps
const print = () => canvas(64, 256, (g, w, h) => { const r = rng(9), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x + .5) / w, e = Math.min(u, 1 - u), groove = [.27, .5, .73].some(q => Math.abs(u - q) < .028) ? .5 : 1, a = smooth(0, .07, e) * (.82 + .25 * smooth(.3, .1, e)) * groove * (.72 + .28 * r()), i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(Math.min(1, a) * 255); } g.putImageData(im, 0, 0); });

export class Skid {
  constructor({ night = false } = {}) {
    this.group = new THREE.Group(); this.night = night; const n = SEG * 4, g = new THREE.BufferGeometry(), idx = []; this.P = new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage); this.C = new THREE.BufferAttribute(new Float32Array(n * 4 * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const uv = new Float32Array(n * 8); for (let i = 0; i < n; i++) { const o = i * 4, v = i * .24; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); uv.set([0, v, 1, v, 0, v + .24, 1, v + .24], i * 8); } g.setAttribute('position', this.P); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', this.C); g.setIndex(idx);
    this.marks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: night ? '#040405' : '#121214', map: this.tread = texture(print()), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.marks.frustumCulled = false; this.marks.renderOrder = 1; this.group.add(this.marks);
    // one strip per wheel: where it was, how dark, and the next place in its part of the buffer
    this.strip = [0, 1, 2, 3].map(i => ({ base: i * SEG, k: 0, on: false, x: 0, y: 0, z: 0, a: 0, l: [0, 0, 0], r: [0, 0, 0] }));
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.A = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(THREE.DynamicDrawUsage); this.B = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(THREE.DynamicDrawUsage); q.setAttribute('at', this.A); q.setAttribute('look', this.B); q.instanceCount = 0;
    this.map = texture(puff(), { repeat: false }); this.U = { map: { value: this.map }, tone: { value: new THREE.Color(night ? '#3b3a3b' : '#dfe1e0') }, car: { value: new THREE.Vector4() } };
    this.smoke = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 at; attribute vec3 look; varying vec2 vU; varying float vA, vH; varying vec3 vC; uniform vec4 car;
void main(){ vec4 p = modelViewMatrix * vec4(at.xyz, 1.); float c = cos(look.y), s = sin(look.y); vec2 q = position.xy * at.w; p.xy += q; vU = mat2(c, s, -s, c) * position.xy * .5 + .5; vA = look.x * smoothstep(1.2, 3.4, -p.z);
vec3 w = at.xyz + q.x * vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) + q.y * vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
vH = w.y - look.z; w -= car.xyz; float a = sin(car.w), b = cos(car.w); vC = vec3(w.x * b - w.z * a, w.y - .75, w.x * a + w.z * b); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 tone; varying vec2 vU; varying float vA, vH; varying vec3 vC;
void main(){ vec3 q = abs(vC - vec3(0., 0., .03)) - vec3(.80, .52, 2.2); float body = length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.), a = texture2D(map, vU).r * vA * smoothstep(.0, .55, vH) * smoothstep(.0, .5, body); if (a < .004) discard; gl_FragColor = vec4(tone, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.smoke.frustumCulled = false; this.smoke.renderOrder = 4; this.group.add(this.smoke);
    this.puffs = Array.from({ length: PUFFS }, () => ({ t: 1, life: 1 })); this.next = 0; this.due = [0, 0, 0, 0]; this.rnd = rng(77); this.alive = 0;
  }
  // s: Session. sky: how light it is, 1 in the open
  update(dt, s, sky = 1) {
    const c = s.car, o = s.at, S = c.s, G = this.group.position, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), R = c.road; if (!(dt > 0)) return;
    // numbers stay small near the car; whatever is half a kilometre behind has been forgotten long ago
    if (Math.hypot(c.x - G.x, c.z - G.z) > 400) { G.set(c.x, o.y, c.z); this.C.array.fill(0); this.C.clearUpdateRanges(); this.C.needsUpdate = true; for (const q of this.strip) q.on = false; for (const p of this.puffs) p.t = p.life; this.alive = 1; }
    const from = [1e9, -1]; this.strip.forEach((q, i) => {
      const px = i < 2 ? S.a : -S.b, py = (i & 1 ? -.5 : .5) * (i < 2 ? S.tF : S.tR), x = c.x - sy * px - cy * py - G.x, z = c.z - cy * px + sy * py - G.z, y = o.y + R.slopeF * px + R.slopeL * py - G.y + .012;
      const a = c.fz[i] < 150 ? 0 : smooth(1.05, 2.3, c.slip[i]) * smooth(.7, 4, c.vs[i]) * Math.min(1, .35 + c.fz[i] / 5200) * .62, dx = x - q.x, dz = z - q.z, far = Math.hypot(dx, dz);
      if (far > 4) q.on = false; if (a < .02 && !q.on) { q.x = x; q.y = y; q.z = z; q.a = 0; } else if (!q.on && far > 0) { this.edge(q, x, y, z, dx, dz, far); q.on = true; q.x = x; q.y = y; q.z = z; q.a = 0; }
      else if (far > .22) { const l = q.l, r = q.r; this.edge(q, x, y, z, dx, dz, far); const v = (q.base + q.k) * 4; this.P.setXYZ(v, ...l); this.P.setXYZ(v + 1, ...r); this.P.setXYZ(v + 2, ...q.l); this.P.setXYZ(v + 3, ...q.r); for (let j = 0; j < 4; j++) this.C.setXYZW(v + j, 1, 1, 1, j < 2 ? q.a : a); from[0] = Math.min(from[0], v); from[1] = Math.max(from[1], v + 4); q.k = (q.k + 1) % SEG; q.x = x; q.y = y; q.z = z; q.a = a; if (a < .02) q.on = false; }
      // smoke from the power going into the rubber
      const w = c.burn[i], rate = Math.min(1, Math.max(0, w - 20000) / 32000); this.due[i] = rate ? this.due[i] + dt * (5 + 17 * rate) : 0; if (this.due[i] > 1) { this.due[i] %= 1; const r = this.rnd, p = this.puffs[this.next = (this.next + 1) % PUFFS], back = c.w[i] * S.tyre.R - c.u; Object.assign(p, { t: 0, life: 1.1 + r() * .9, x: x + (r() - .5) * .2, y0: y, y: y + .14, z: z + (r() - .5) * .2, size: .34 + r() * .16, grow: 1.05 + rate * .8, a: .16 + .34 * rate, turn: r() * 6.28, spin: (r() - .5) * 1.4, vx: (-sy * c.u - cy * c.v) * .16 + sy * Math.min(5, Math.max(-5, back)) * .14 + (r() - .5) * .7, vy: .35 + r() * .5, vz: (-cy * c.u + sy * c.v) * .16 + cy * Math.min(5, Math.max(-5, back)) * .14 + (r() - .5) * .7 }); }
    });
    if (from[1] > 0) for (const [A, n] of [[this.P, 3], [this.C, 4]]) { A.clearUpdateRanges(); A.addUpdateRange(from[0] * n, (from[1] - from[0]) * n); A.needsUpdate = true; }
    let k = 0; for (const p of this.puffs) { if (p.t >= p.life) continue; p.t += dt; const f = p.t / p.life, drag = Math.exp(-dt * 1.3); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= drag; p.vz *= drag; this.A.setXYZW(k, p.x, p.y + p.size * .3, p.z, p.size + p.grow * Math.sqrt(p.t) * 1.05); this.B.setXYZ(k, p.a * smooth(0, .10, f) * (1 - f) ** 1.4, p.turn + p.spin * p.t, p.y0); k++; }
    this.smoke.geometry.instanceCount = k; this.smoke.visible = k > 0; if (k) { this.U.car.value.set(c.x - G.x, o.y - G.y, c.z - G.z, c.yaw); this.A.needsUpdate = this.B.needsUpdate = true; this.U.tone.value.set(this.night ? '#3b3a3b' : '#dfe1e0').multiplyScalar(.35 + .65 * sky); } this.marks.visible = true;
  }
  edge(q, x, y, z, dx, dz, far) { const nx = -dz / far * WIDE / 2, nz = dx / far * WIDE / 2; q.l = [x - nx, y, z - nz]; q.r = [x + nx, y, z + nz]; }
  dispose() { this.map.dispose(); this.tread.dispose(); for (const m of [this.marks, this.smoke]) { m.geometry.dispose(); m.material.dispose(); } }
}
