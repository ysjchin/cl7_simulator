// The country round the road: hills, sea, every tall building, the big bridges.
// It is built once and stays; js/world/corridor.js adds the detail beside the car as it goes.
import * as THREE from '../../vendor/three/three.module.min.js';
import { canvas, texture, tileNoise, rng } from './paint.js';
import { lam, basic, merge, tint } from './build.js';
import { heightIn, LW } from './maps.js';
import { patches } from './corridor.js';

export const FAR = 1;                                                     // drawn in the distant pass as well
const both = o => { o.layers.enable(FAR); return o; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const attr = (g, n, a, w, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, w, norm));

// ---- hills, one mesh for every `size` squares of the grid
const TONE = { shore: '#a49f86', flat: '#8f9572', low: '#5f7a42', wood: '#4c6a37', high: '#7f8a50', top: '#98995f', rock: '#8e8a7c' };
function canopy() {                                                       // treetops from a distance, in grey
  return canvas(512, 512, (g, w, h) => { const r = rng(31), N = tileNoise(w, h, 5, 5, 8); g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, q = 4 + r() ** 2 * 11, v = 122 + r() * 56 + (N[(y | 0) * w + (x | 0)] - .5) * 34 | 0; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox < -q || x + ox > w + q || y + oy < -q || y + oy > h + q) continue; const l = g.createRadialGradient(x + ox - q * .3, y + oy - q * .35, q * .1, x + ox, y + oy, q); l.addColorStop(0, `rgba(${v + 22},${v + 22},${v + 16},.9)`); l.addColorStop(.6, `rgba(${v},${v},${v},.7)`); l.addColorStop(1, `rgba(${v - 50},${v - 50},${v - 46},0)`); g.fillStyle = l; g.beginPath(); g.arc(x + ox, y + oy, q, 0, 7); g.fill(); } } });
}
const PATCH = patches(5);
function hills(grid, size, mat, hole) {
  const { x: X0, z: Z0, step, nx, ny, h } = grid, out = [], C = Object.fromEntries(Object.entries(TONE).map(([k, v]) => [k, new THREE.Color(v)])), c = new THREE.Color(), H = (i, j) => h[clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)];
  for (let tj = 0; tj < ny - 1; tj += size) for (let ti = 0; ti < nx - 1; ti += size) {
    const a = Math.min(size, nx - 1 - ti), b = Math.min(size, ny - 1 - tj), n = (a + 1) * (b + 1), P = new Float32Array(n * 3), Q = new Int8Array(n * 4), U = new Float32Array(n * 2), K = new Uint8Array(n * 4), I = [], ox = X0 + ti * step, oz = Z0 + tj * step; let k = 0, dry = false;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++, k++) {
      const gi = ti + i, gj = tj + j, y = H(gi, gj), dx = (H(gi + 1, gj) - H(gi - 1, gj)) / (2 * step), dz = (H(gi, gj + 1) - H(gi, gj - 1)) / (2 * step), l = Math.hypot(dx, 1, dz), sl = Math.hypot(dx, dz), v = PATCH(gi * .34, gj * .34) * .55 + PATCH(gi * .11 + 7, gj * .11) * .45; if (y > -2) dry = true;
      P[k * 3] = i * step; P[k * 3 + 1] = y; P[k * 3 + 2] = j * step; Q[k * 4] = -dx / l * 127; Q[k * 4 + 1] = 127 / l; Q[k * 4 + 2] = -dz / l * 127; U[k * 2] = (ox + i * step) / 125; U[k * 2 + 1] = (oz + j * step) / 125;
      c.copy(y < 3 ? C.shore : C.flat).lerp(C.low, clamp((sl - .05) * 9, 0, 1)).lerp(C.wood, clamp((sl - .16) * 5, 0, 1)); if (y > 230) c.lerp(C.high, clamp((y - 230) / 170, 0, .8)); if (y > 480) c.lerp(C.top, clamp((y - 480) / 260, 0, .8)); if (sl > .75) c.lerp(C.rock, clamp((sl - .75) * 2, 0, .5)); const m = .86 + v * .28;
      K[k * 4] = Math.min(255, Math.sqrt(c.r * m) * 255); K[k * 4 + 1] = Math.min(255, Math.sqrt(c.g * m) * 255); K[k * 4 + 2] = Math.min(255, Math.sqrt(c.b * m) * 255); K[k * 4 + 3] = 255;
    }
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { if (hole && hole(ox + (i + .5) * step, oz + (j + .5) * step)) continue; const p = j * (a + 1) + i, q = p + 1, r = p + a + 1, s = r + 1; I.push(p, r, q, q, r, s); }
    if (!dry || !I.length) continue;
    // a finer piece hangs a skirt round its edge, so no light shows where it meets the coarser land
    const g = new THREE.BufferGeometry(); attr(g, 'position', P, 3); attr(g, 'normal', Q, 4, true); attr(g, 'uv', U, 2); attr(g, 'color', K, 4, true); g.setIndex(I); g.computeBoundingSphere(); const m = both(new THREE.Mesh(g, mat)); m.position.set(ox, 0, oz); m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.at = [ox, oz, a * step, b * step]; out.push(m);
  }
  return out;
}
function skirt(grid, mat) {                                              // round the finer patch
  const { x, z, step, nx, ny, h } = grid, E = [], P = [], I = []; for (let i = 0; i < nx; i++) E.push([i, 0]); for (let j = 1; j < ny; j++) E.push([nx - 1, j]); for (let i = nx - 2; i >= 0; i--) E.push([i, ny - 1]); for (let j = ny - 2; j >= 0; j--) E.push([0, j]);
  for (const [i, j] of E) { const y = h[j * nx + i]; P.push(i * step, y, j * step, i * step, y - 40, j * step); } for (let k = 0; k < E.length - 1; k++) { const a = k * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } const n = P.length / 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); attr(g, 'normal', new Float32Array(n * 3).fill(0).map((v, i) => i % 3 === 1 ? 1 : 0), 3); attr(g, 'uv', new Float32Array(n * 2), 2); attr(g, 'color', new Float32Array(n * 3).fill(.33), 3); g.setIndex(I); const m = both(new THREE.Mesh(g, mat)); m.position.set(x, 0, z); return m;
}

// ---- the walls of buildings: six kinds of front, each a square picture that repeats. The fourth channel marks the glass,
// and after dark some of it is lit.
const S = 256, KIND = { house: 0, estate: 1, tower: 2, works: 3, glass: 4, plain: 5 }, BAY = [[7, 3.05], [13.6, 11.6], [12.8, 12], [16, 15], [12, 14.4], [12, 12]];     // metres covered by one picture
function fronts() {
  const data = new Uint8Array(S * S * 4 * 6), put = (k, draw) => { const wall = canvas(S, S, g => draw(g, false)), glass = canvas(S, S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); draw(g, true); }), a = wall.getContext('2d').getImageData(0, 0, S, S).data, b = glass.getContext('2d').getImageData(0, 0, S, S).data, o = k * S * S * 4; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const q = (j * S + i) * 4, p = o + ((S - 1 - j) * S + i) * 4; data[p] = a[q]; data[p + 1] = a[q + 1]; data[p + 2] = a[q + 2]; data[p + 3] = b[q]; } };
  const r = rng(77), base = (g, m, c, n = 900) => { if (m) return; g.fillStyle = c; g.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.06)'; g.fillRect(r() * S, r() * S, 2 + r() * 10, 1 + r() * 14); } }, pane = (g, m, x, y, w, h, tone = '#3c4a52') => { if (m) { g.fillStyle = '#fff'; g.fillRect(x + 1, y + 1, w - 2, h - 2); return; } g.fillStyle = 'rgba(20,20,20,.55)'; g.fillRect(x - 1, y - 1, w + 2, h + 2); const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#5f7480'); l.addColorStop(.4, tone); l.addColorStop(1, '#28323a'); g.fillStyle = l; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + w / 2 - .5, y, 1, h); };
  put(0, (g, m) => { base(g, m, '#e9e4da', 500); if (!m) { g.fillStyle = 'rgba(90,80,70,.4)'; g.fillRect(0, S - 10, S, 4); } pane(g, m, 26, 74, 62, 92); pane(g, m, 150, 52, 78, 150); if (!m) { g.fillStyle = 'rgba(70,74,78,.85)'; g.fillRect(138, 150, 102, 4); for (let x = 140; x < 240; x += 8) g.fillRect(x, 150, 2, 54); g.fillStyle = '#cfcac0'; g.fillRect(136, 204, 106, 9); g.fillStyle = '#d4d6d4'; g.fillRect(98, 126, 28, 24); } });
  // four bays wide, four floors high: a window, an air conditioner on its shelf, a stain below
  const flats = (k, wall, band, win) => put(k, (g, m) => { base(g, m, wall); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 64, y = j * 64; if (!m && band && i % 2 === 0) { g.fillStyle = band; g.fillRect(x, y, 30, 64); } for (const [wx, wy, ww, wh] of win(i)) pane(g, m, x + wx, y + wy, ww, wh); if (!m) { g.fillStyle = 'rgba(214,216,212,.95)'; g.fillRect(x + 44, y + 42, 13, 9); g.fillStyle = 'rgba(40,40,40,.5)'; g.fillRect(x + 44, y + 51, 13, 2); g.fillStyle = 'rgba(60,56,50,.13)'; g.fillRect(x + 46, y + 53, 8, 11); g.fillStyle = 'rgba(70,64,58,.28)'; g.fillRect(x, y + 62, 64, 2); } } });
  flats(1, '#cfc8ba', 'rgba(196,140,110,.38)', () => [[8, 14, 20, 24], [38, 16, 18, 20]]); flats(2, '#d9cfc2', 'rgba(150,120,96,.25)', i => i % 2 ? [[6, 10, 30, 34], [44, 14, 12, 20]] : [[8, 12, 26, 32], [42, 12, 16, 24]]);
  put(3, (g, m) => { base(g, m, '#bdb9ad'); for (let j = 0; j < 4; j++) { for (let i = 0; i < 4; i++) pane(g, m, i * 64 + 5, j * 64 + 18, 54, 22, '#4a5558'); if (!m) { g.fillStyle = 'rgba(80,76,70,.35)'; g.fillRect(0, j * 64, S, 3); } } });
  put(4, (g, m) => { base(g, m, '#5b7480', 200); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const x = i * 32, y = j * 64; if (m) { g.fillStyle = '#fff'; g.fillRect(x + 2, y + 8, 28, 48); } else { const v = 96 + r() * 46 | 0; g.fillStyle = `rgb(${v - 34},${v},${v + 16})`; g.fillRect(x + 1, y + 6, 30, 52); g.fillStyle = 'rgba(210,220,226,.4)'; g.fillRect(x, y, 1, 64); g.fillRect(x, y + 2, 32, 2); } } });
  put(5, (g, m) => base(g, m, '#a8a498'));
  const t = new THREE.DataArrayTexture(data, S, S, 6); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function wallMat(night) {
  const map = fronts(), m = lam({ vertexColors: true }); m.userData.array = map;
  m.onBeforeCompile = sh => { sh.uniforms.uFront = { value: map }; sh.uniforms.uLit = { value: night ? 1 : 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 front; varying vec4 vFront;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFront = front;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform mediump sampler2DArray uFront; uniform float uLit; varying vec4 vFront; float hh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`)
      .replace('#include <map_fragment>', 'vec4 fr = texture(uFront, vec3(vFront.xy, floor(vFront.z + .5))); diffuseColor.rgb *= fr.rgb;')
      // each window decides for itself; far off, where windows are smaller than a pixel, only their average is left
      .replace('#include <emissivemap_fragment>', `if (uLit > 0.) { vec2 w = vFront.xy * (vFront.z < .5 ? vec2(2., 1.) : vec2(4.)), i = floor(w); float q = hh(i + vFront.w * 91.7), sp = max(fwidth(w.x), fwidth(w.y)), on = mix(step(.60, q), .40, smoothstep(.55, 1.6, sp)), hue = hh(i.yx + vFront.w * 17.3 + 3.);
  vec3 tone = mix(mix(vec3(1., .70, .36), vec3(1., .88, .66), hue), vec3(.72, .86, 1.), step(.78, hue)); totalEmissiveRadiance += tone * on * fr.a * (vFront.z > 3.5 && vFront.z < 4.5 ? .34 : .62) * (vFront.z > 4.5 ? 0. : 1.) * (.55 + .7 * hh(i + 5. + vFront.w)); }`); };
  return m;
}
// boxes with fronts, gathered by district
class Town {
  constructor(size) { this.size = size; this.sets = new Map(); this.c = new THREE.Color(); }
  // centre, base height, half extents along (ax, az) and across, top height
  box(x, y, z, ax, az, a, b, top, kind, colour, seed) {
    const key = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`; let s = this.sets.get(key); if (!s) this.sets.set(key, s = { x: Math.floor(x / this.size) * this.size, z: Math.floor(z / this.size) * this.size, p: [], n: [], f: [], c: [], i: [] });
    x -= s.x; z -= s.z; const px = -az, pz = ax, [bw, bh] = BAY[kind], c = this.c.set(colour), k = [Math.min(255, Math.sqrt(c.r) * 255), Math.min(255, Math.sqrt(c.g) * 255), Math.min(255, Math.sqrt(c.b) * 255), 255], h = top - y, e = [[a, b], [a, -b], [-a, -b], [-a, b]], P = e.map(([u, v]) => [x + ax * u + px * v, z + az * u + pz * v]);
    const face = (p, q, nx, nz, w) => { const o = s.p.length / 3, m = Math.max(1, Math.round(w / bw * 4)) / 4, t = Math.max(1, Math.round(h / bh * 4)) / 4; s.p.push(p[0], y, p[1], q[0], y, q[1], q[0], top, q[1], p[0], top, p[1]); for (let i = 0; i < 4; i++) { s.n.push(nx * 127, 0, nz * 127, 0); s.c.push(...k); } s.f.push(0, 0, kind, seed, m, 0, kind, seed, m, t, kind, seed, 0, t, kind, seed); s.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    face(P[0], P[1], ax, az, b * 2); face(P[1], P[2], -px, -pz, a * 2); face(P[2], P[3], -ax, -az, b * 2); face(P[3], P[0], px, pz, a * 2);
    const o = s.p.length / 3; for (const [i, q] of P.entries()) { s.p.push(q[0], top, q[1]); s.n.push(0, 127, 0, 0); s.c.push(...k); s.f.push(e[i][0] / 12, e[i][1] / 12, 5, seed); } s.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  meshes(mat) { return [...this.sets.values()].map(s => { const g = new THREE.BufferGeometry(); attr(g, 'position', new Float32Array(s.p), 3); attr(g, 'normal', new Int8Array(s.n), 4, true); attr(g, 'front', new Float32Array(s.f), 4); attr(g, 'color', new Uint8Array(s.c), 4, true); g.setIndex(s.i); g.computeBoundingSphere(); const m = both(new THREE.Mesh(g, mat)); m.position.set(s.x, 0, s.z); m.matrixAutoUpdate = false; m.updateMatrix(); return m; }); }
}
const PAINT = { house: ['#ffffff', '#fff6e6', '#f6e3d2', '#ece9e2', '#f3d9cf', '#e4ead9'], estate: ['#ffffff', '#f4ece0', '#e6efe9', '#f6e0d2', '#dfe8ef', '#efe4c8'], tower: ['#ffffff', '#f3e9dc', '#efdccb', '#e3e6e8', '#e9d8d0'], works: ['#ffffff', '#ece8dc', '#dfe4e2'], glass: ['#ffffff', '#dfeef2', '#c8dbe4', '#e8e2d2'] };
function buildings(map) {
  const T = new Town(4250), R = map.road, V = map.verge, o = {}, pick = (k, v) => PAINT[k][Math.floor(v * PAINT[k].length)];
  // height of the ground beside the road, from the measured cross-sections
  const base = (s, d) => { if (!V || !map.verge) return 0; return map.ground(s, d); };
  for (const [n, b] of map.box.entries()) {
    let x, z, y, a; if (b.s !== undefined) { R.at(b.s, 0, o); a = Math.atan2(-o.tz, o.tx) + b.turn; const ry = o.y; R.at(b.s, b.d, o); x = o.x; z = o.z; const m = (b.l + b.w) / 4, hd = (Math.abs(b.l * Math.sin(b.turn)) + Math.abs(b.w * Math.cos(b.turn))) / 2, on = b.d + hd > -map.edge(b.s, false) + 1 && b.d - hd < map.edge(b.s, true) - 1; b.on = on; y = on ? ry + Math.max(0, map.lift(b.s)) + 11.7 : ry + Math.min(base(b.s, b.d), base(b.s - m, b.d), base(b.s + m, b.d), base(b.s, b.d - m), base(b.s, b.d + m)); } else { x = b.x; z = b.z; a = b.turn; const m = Math.max(b.l, b.w) / 2; y = Math.min(heightIn(map.land, x, z), heightIn(map.land, x + m, z), heightIn(map.land, x - m, z), heightIn(map.land, x, z + m), heightIn(map.land, x, z - m)); }
    const ax = Math.cos(a), az = -Math.sin(a), v = hash(n, 3), top = y + b.h, l = b.l / 2, w = b.w / 2; y -= 3; b.x = x; b.z = z; b.y = y + 3; b.ax = ax; b.az = az;
    if (b.kind === 0) { T.box(x, y, z, ax, az, l, w, top, KIND.house, pick('house', v), v); if (b.h > 6 && v > .35) T.box(x + ax * l * .4, top - .2, z + az * l * .4, ax, az, Math.min(1.8, l * .4), Math.min(1.6, w * .4), top + 2.4, KIND.plain, '#e2ddd0', v); }
    else if (b.kind === 2) { T.box(x, y, z, ax, az, l, w, top, KIND.works, pick('works', v), v); if (b.h > 14) T.box(x, top - .2, z, ax, az, l * .3, w * .3, top + 4, KIND.plain, '#cfcbbf', v); }
    else if (b.kind === 3) { const k = v < .5 ? 'estate' : 'tower', c = pick(k, hash(n >> 2, 9)); T.box(x, y, z, ax, az, l, w * .44, top, KIND[k], c, v); T.box(x, y, z, ax, az, l * .44, w, top - .3, KIND[k], c, hash(n, 5)); T.box(x, top - .4, z, ax, az, l * .26, w * .26, top + 6, KIND.plain, '#d8d4c8', v); }
    else { const k = b.h > 30 || v < .6 ? 'estate' : v < .85 ? 'tower' : 'glass'; T.box(x, y, z, ax, az, l, w, top, KIND[k], pick(k, hash(n >> 1, 4)), v); if (b.h > 18) T.box(x, top - .3, z, ax, az, l * .24, w * .34, top + 4, KIND.plain, '#d5d1c6', v); }
  }
  // towers further off are known by position and height only; any whose guessed size would reach the road steps back from it
  const near = new Map(), CELL = 160, key = (i, j) => i * 4096 + j; for (let i = 0; i < R.n; i += 6) { const k = key(Math.floor(R.X[i] / CELL), Math.floor(R.Z[i] / CELL)); if (!near.has(k)) near.set(k, []); near.get(k).push(i); }
  const clear = (x, z, r) => { const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); let best = 1e9, at = -1; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of near.get(key(ci + i, cj + j)) || []) { const e = (R.X[q] - x) ** 2 + (R.Z[q] - z) ** 2; if (e < best) { best = e; at = q; } } if (at < 0) return [x, z]; const s = at * R.ds, d = (x - R.X[at]) * -R.TZ[at] + (z - R.Z[at]) * R.TX[at], right = map.lanes ? d > map.gap(s) / 2 : d > 0, want = map.edge(s, right) + 3 + r, move = want - Math.abs(d); return move > 0 && Math.sqrt(best) < want + 12 ? [x + (right ? 1 : -1) * -R.TZ[at] * move, z + (right ? 1 : -1) * R.TX[at] * move] : [x, z]; };
  for (let [n, [x, z, h]] of map.towers.entries()) { const v = hash(n, 11), a = hash(n >> 2, 2) * Math.PI, y = Math.max(0, heightIn(map.land, x, z)), big = h > 125, k = big && v < .7 ? 'glass' : v < .5 ? 'estate' : 'tower', l = big ? 19 + v * 8 : 14 + v * 9; [x, z] = clear(x, z, l * 1.4); T.box(x, y - 4, z, Math.cos(a), -Math.sin(a), l, l * (.62 + hash(n, 6) * .38), y + h, KIND[k], pick(k, hash(n, 8)), v); }
  return T;
}

// ---- water: the sky's colour at a glancing look, ripples close by
function water(sky, night) {
  const noise = texture(canvas(256, 256, (g, w, h) => { const A = tileNoise(w, h, 6, 6, 3), B = tileNoise(w, h, 17, 17, 9), C = tileNoise(w, h, 40, 40, 4), im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { im.data[i * 4] = (A[i] * .5 + B[i] * .32 + C[i] * .18) * 255; im.data[i * 4 + 1] = (B[(i + 77 * w) % (w * h)] * .6 + C[(i + 31) % (w * h)] * .4) * 255; im.data[i * 4 + 2] = 0; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }), { srgb: false, aniso: 4 }), p = sky.p, c = v => ({ value: new THREE.Color(v) });
  const mat = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uN: { value: noise }, uT: { value: 0 }, uDeep: c(night ? '#04080f' : '#2f5f6b'), uShal: c(night ? '#0a1220' : '#5e8a8c'), uHor: c(p.horizon), uMid: c(p.mid), uSun: { value: sky.sun }, uSunC: c(p.sunColour), uGlint: { value: night ? .25 : 1 } },
    vertexShader: `varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `varying vec3 vW; uniform sampler2D uN; uniform float uT, uGlint; uniform vec3 uDeep, uShal, uHor, uMid, uSun, uSunC;\n#include <common>\n#include <fog_pars_fragment>
void main(){ vec3 v = cameraPosition - vW; float d = length(v); v /= d; vec2 q = vW.xz; vec4 a = texture2D(uN, q / 46. + vec2(uT * .011, uT * .007)), b = texture2D(uN, q / 13. - vec2(uT * .019, uT * -.013)), e = texture2D(uN, q / 640. + vec2(uT * .0012)); float k = 1. / (1. + d * .0022);
  vec3 n = normalize(vec3((a.r - .5) * .34 + (b.r - .5) * .22 * k, 1., (a.g - .5) * .34 + (b.g - .5) * .22 * k)); float f = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.); f = min(f, .82); vec3 r = reflect(-v, n); vec3 sky = mix(uHor, uMid, smoothstep(.02, .45, abs(r.y)));
  vec3 c = mix(mix(uDeep, uShal, e.r * .8), sky, f); c += uSunC * pow(max(dot(r, uSun), 0.), 160.) * uGlint * .9; gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
  const m = both(new THREE.Mesh(new THREE.PlaneGeometry(44000, 40000, 8, 8).rotateX(-Math.PI / 2), mat)); m.frustumCulled = false; m.position.set(0, 0, 0); m.renderOrder = -2; return m;
}

// ---- lamps seen from far off: never smaller than a pixel or so, dimmer with distance
export function dots(list, { size = 1.2, min = 1.3, power = 1 } = {}) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(list.flatMap(p => { c.set(p[3] || '#ffc58a'); return [c.r, c.g, c.b]; }), 3)); const U = { uPx: { value: 500 }, uSize: { value: size }, uMin: { value: min }, uPow: { value: power } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, vertexShader: `attribute vec3 tone; uniform float uPx, uSize, uMin, uPow; varying vec3 vC; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; float d = max(1., -p.z), z = uPx * uSize / d; gl_PointSize = clamp(z, uMin, 40.); vC = tone * uPow * min(1., .25 + z / uMin * .75) * exp(-d / 9000.); }`, fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * pow(max(0., 1. - r), 1.6), 1.);\n#include <colorspace_fragment>\n}` }));
  const V = new THREE.Vector2(); m.onBeforeRender = (r, s, cam) => { U.uPx.value = r.getDrawingBufferSize(V).y * .5 * cam.projectionMatrix.elements[5]; }; m.renderOrder = 4; m.frustumCulled = false; return m;
}

// ---- the road itself from a distance, on ground too coarse to show it, and its lamps at night
function longRoad(map, night) {
  const R = map.road, out = [], wide = map.lanesAt, step = wide ? 6 : 4, piece = 96, mat = lam({ color: night ? '#2c2d33' : '#7b7c80', side: THREE.DoubleSide }), o = {}, lamps = [];
  for (let c = 0; c < R.n / step; c += piece) { const P = [], I = [], i0 = c * step, X = R.X[i0 % R.n], Z = R.Z[i0 % R.n]; let last = -9; for (let k = 0; k <= piece; k++) { const i = i0 + k * step; if (!R.closed && i > R.n - 1) break; const s = i * R.ds, n = P.length / 3; if (map.tunnel(s)) { last = -9; continue; }
        const L = wide ? -(map.lanesAt(s) * LW + 1) : -3.6, g = wide ? map.gap(s) : 0, both = wide && !map.oTunnel(s) && !(g > 14), Q = wide ? g + map.oppAt(s) * LW + 1 : 3.6, up = wide ? map.lift(s) : 0; for (const [d, y] of [[L, 0], [wide ? .3 : Q, 0], [both ? g : .3, both ? up : 0], [both ? Q : .3, both ? up : 0]]) { R.at(s, d, o); P.push(o.x - X, o.y - .32 + y, o.z - Z); }
        if (last === k - 1) for (const j of [0, 2]) I.push(n + j, n + j - 4, n + j + 1, n + j + 1, n + j - 4, n + j - 3); last = k; if (night && k < piece && k % (wide ? 2 : 6) === 0) { R.at(s, wide ? g / 2 : 3, o); lamps.push([o.x, o.y + (wide ? 11.6 : 7.6), o.z]); } }
    if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = both(new THREE.Mesh(g, mat)); m.position.set(X, 0, Z); m.matrixAutoUpdate = false; m.updateMatrix(); out.push(m); }
  if (night) { const d = dots(lamps, { size: 2.4, min: 1.6, power: .9 }); d.layers.set(FAR); out.push(d); } return out;
}

// ---- Ting Kau and Tsing Ma, which stand over the first miles of Tuen Mun Road; the radar on Tai Mo Shan
function landmarks(map) {
  const solid = [], wires = [], C = '#d5d3cb', bar = (x, y, z, w, h, d, yaw, c = C) => solid.push(tint(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0).rotateY(yaw).translate(x, y, z), c, .1)), deck = (a, b, w, t, c) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), g = new THREE.BoxGeometry(w, t, l).rotateX(-Math.atan2(b[1] - a[1], l) * -1).rotateY(Math.atan2(b[0] - a[0], b[2] - a[2])); g.rotateY(0); solid.push(tint(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - t / 2, (a[2] + b[2]) / 2), c || '#b9bab6', .1)); };
  // Ting Kau: three single masts, four rows of stays
  const T = [[-1523.6, 7438.1, 158], [-1733.5, 7012.2, 194], [-1929.4, 6614.8, 170]], ya = Math.atan2(T[2][0] - T[0][0], T[2][1] - T[0][1]), y0 = 76, ex = Math.sin(ya), ez = Math.cos(ya), px = ez, pz = -ex, D = [[T[0][0] - ex * 128, y0 - 4, T[0][1] - ez * 128], [T[0][0], y0, T[0][1]], [T[1][0], y0 + 5, T[1][1]], [T[2][0], y0 + 9, T[2][1]], [T[2][0] + ex * 128, y0 + 10, T[2][1] + ez * 128]];
  for (let i = 0; i < 4; i++) for (const f of [-1, 1]) deck([D[i][0] + px * 11.6 * f, D[i][1], D[i][2] + pz * 11.6 * f], [D[i + 1][0] + px * 11.6 * f, D[i + 1][1], D[i + 1][2] + pz * 11.6 * f], 18, 1.9);
  T.forEach(([x, z, h], i) => { const g = new THREE.CylinderGeometry(2.1, 5.2, h, 8, 1), d = D[i + 1][1]; solid.push(tint(g.translate(x, h / 2, z), C, .1)); bar(x, d - 9, z, 44, 5, 5, ya, C); for (const f of [-1, 1]) for (const e of [-1, 1]) for (let k = 1; k <= 13; k++) { const a = Math.min(k * 17, (i === 0 && f < 0) || (i === 2 && f > 0) ? 122 : 226), q = clamp((a * f + (f < 0 ? [128, 475, 443][i] : 0)) / [128, 475, 443, 128][f < 0 ? i : i + 1], 0, 1), A = D[f < 0 ? i : i + 1], B = D[f < 0 ? i + 1 : i + 2], y = A[1] + (B[1] - A[1]) * q; wires.push(x, h - 3 - (13 - k) * 3.4, z, x + ex * a * f + px * 20.5 * e, y, z + ez * a * f + pz * 20.5 * e); } });
  // Tsing Ma: two portal towers 206 m high, main cables, hangers
  const A = [-2981.4, 8663.5], B = [-1660.1, 8269.8], l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, yw = Math.atan2(ux, uz), qx = uz, qz = -ux, road = 74, at = (t, y, e) => [A[0] + ux * t + qx * 18 * e, y, A[1] + uz * t + qz * 18 * e];
  for (const t of [0, l]) { for (const e of [-1, 1]) { const p = at(t, 0, e); solid.push(tint(new THREE.BoxGeometry(6, 206, 9).translate(0, 103, 0).rotateY(yw + Math.PI / 2).translate(p[0], 0, p[2]), C, .1)); } for (const y of [58, 104, 150, 199]) { const p = at(t, y, 0); bar(p[0], y, p[2], 38, 6.5, 5, yw, C); } }
  deck(at(-515, road - 6, 0), at(0, road, 0), 41, 7.6, '#c9cbc9'); deck(at(0, road, 0), at(l / 2, road + 6, 0), 41, 7.6, '#c9cbc9'); deck(at(l / 2, road + 6, 0), at(l, road, 0), 41, 7.6, '#c9cbc9'); deck(at(l, road, 0), at(l + 330, road - 8, 0), 41, 7.6, '#c9cbc9');
  const sag = t => t < 0 ? 206 + t / 360 * 122 : t > l ? 206 - (t - l) / 330 * 130 : 206 - 124 * (1 - ((t / l - .5) * 2) ** 2); for (const e of [-1, 1]) { for (let t = -360; t < l + 330; t += 23) { const u = Math.min(l + 330, t + 23), a = at(t, sag(t), e), b = at(u, sag(u), e); wires.push(...a, ...b); a[1] += .8; b[1] += .8; wires.push(...a, ...b); if (t > -340 && t < l + 300) wires.push(...at(t, sag(t), e), ...at(t, road + (t > 0 && t < l ? 6 * (1 - Math.abs(t / l - .5) * 2) : 0), e)); } }
  // the weather radar on the summit
  const g = map.land[map.land.length - 1]; let m = 0; for (let i = 1; i < g.h.length; i++) if (g.h[i] > g.h[m]) m = i; const sx = g.x + m % g.nx * g.step, sz = g.z + Math.floor(m / g.nx) * g.step, sy = g.h[m]; if (sy > 800) { bar(sx, sy - 3, sz, 26, 11, 18, .5, '#e4e4de'); solid.push(tint(new THREE.CylinderGeometry(4, 4.4, 14, 10).translate(sx + 4, sy + 9, sz), '#e9e9e4')); solid.push(tint(new THREE.SphereGeometry(6.4, 16, 12).translate(sx + 4, sy + 21, sz), '#f6f6f2')); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const L = both(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#cfd3d2', transparent: true, opacity: .55 }))); const M = both(new THREE.Mesh(merge(solid), lam({ vertexColors: true }))); return [M, L];
}

// both ends of every tunnel that runs under a hill
function mouths(map) {
  const out = [], H = map.H, R = map.road, o = {}; if (!map.lanes) return out; const inside = i => map.tunnel(i * H) || map.oTunnel(i * H), N = map.N;
  for (let i = 0; i < N; i++) { const a = !!inside(i), b = !!inside((i + 1) % N); if (a === b) continue; const s = (i + .5) * H, deep = s + (b ? 60 : -60), back = s + (b ? -45 : 45); if (Math.max(map.column(deep, 2, false)[1], map.column(deep, 2, true)[1]) < 14) continue; let l = 1e9, r = 1e9; const c = s + (b ? -30 : 30); for (let d = -115; d <= 115; d += 10) { l = Math.min(l, map.edge(c + d, false) + map.reach(c + d, false)); r = Math.min(r, map.edge(c + d, true) + map.reach(c + d, true)); } R.at(c, 0, o); out.push({ s, x: o.x, z: o.z, tx: o.tx, tz: o.tz, half: 112, l: l - 4, r: r - 4 }); void back; }
  // two mouths across a narrow valley share one opening
  for (let k = 0; k < out.length - 1; k++) { const a = out[k], b = out[k + 1]; if (b.s - a.s > 260) continue; const s = (a.s + b.s) / 2; R.at(s, 0, o); out.splice(k, 2, { s, x: o.x, z: o.z, tx: o.tx, tz: o.tz, half: (b.s - a.s) / 2 + 82, l: Math.min(a.l, b.l), r: Math.min(a.r, b.r) }); }
  return out;
}

export class Land {
  constructor(map, sky, { night = false } = {}) {
    this.group = new THREE.Group(); this.group.name = 'land'; const [far, near] = map.land, canopyT = texture(canopy(), { aniso: 4 }), hill = lam({ map: canopyT, vertexColors: true, color: night ? '#8f97a8' : '#ffffff' }); hill.color.multiplyScalar(night ? 1 : 1.55);
    // the hillside over a tunnel is too coarse to leave its mouth open, so it is cut away there and the finer ground takes its place
    this.cut = { value: new THREE.Vector4(0, 0, 1, 0) }; this.cutSize = { value: new THREE.Vector3(0, 0, 0) }; this.map = map; this.mouths = mouths(map); if (this.mouths.length) hill.onBeforeCompile = sh => { sh.uniforms.uCut = this.cut; sh.uniforms.uCutSize = this.cutSize; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = (modelMatrix * vec4(position, 1.)).xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat; uniform vec4 uCut; uniform vec3 uCutSize;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec2 q = vFlat - uCut.xy; float a = dot(q, uCut.zw), b = dot(q, vec2(-uCut.w, uCut.z)); if (abs(a) < uCutSize.x && b > -uCutSize.y && b < uCutSize.z) discard; }'); };
    this.wallM = wallMat(night); const hole = near && ((x, z) => x > near.x && z > near.z && x < near.x + (near.nx - 1) * near.step && z < near.z + (near.ny - 1) * near.step);
    this.hills = [...hills(far, 34, hill, hole), ...(near ? hills(near, 25, hill) : [])]; if (near) this.hills.push(skirt(near, hill)); this.sea = water(sky, night); this.group.add(...this.hills, this.sea, ...buildings(map).meshes(this.wallM), ...longRoad(map, night), ...landmarks(map));
  }
  // s: where the car is
  update(dt, s) { this.sea.material.uniforms.uT.value += dt; if (s === undefined || !this.mouths.length) return; let m = null, near = 1e9; for (const q of this.mouths) { const d = Math.abs(this.map.road.gap(s, q.s)); if (d < near) { near = d; m = q; } } if (near < 1000) { this.cut.value.set(m.x, m.z, m.tx, m.tz); this.cutSize.value.set(m.half, m.l, m.r); } else this.cutSize.value.set(0, 0, 0); }
  dispose() { this.wallM.userData.array.dispose(); this.sea.material.uniforms.uN.value.dispose(); }
}
void basic;
