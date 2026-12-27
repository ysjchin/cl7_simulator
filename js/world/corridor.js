// The road and what stands beside it, laid a piece at a time ahead of the car and taken up again behind it.
// Works from the measured cross-sections in js/world/maps.js; both real roads use it.
import * as THREE from '../../vendor/three/three.module.min.js';
import { canvas, texture, tileNoise, rng, asphalt, concrete, foliage } from './paint.js';
import { lam, basic, smooth, merge, tint, treeCards } from './build.js';
import { studs, glows, poolMat } from './night.js';
import { LW, LAND } from './maps.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
// one picture 9 m long holds a lane, plain asphalt and the painted lines; [from, to] across it
const ART = { lane: [.001, .499], plain: [.505, .62], white: [.63, .745], yellow: [.755, .87], double: [.88, .995] }, LINE = .6;     // a line strip is 0.6 m wide
function surface(dashes) {
  const lane = asphalt({ width: LW, length: 9, px: 512, py: 1024, seed: 9, base: [113, 113, 114], cracks: 0, tracks: [[LW / 2 - .76, .44], [LW / 2 + .76, .44]], lines: dashes ? [[0, .15, '#efeee6', 2, 7], [LW, .15, '#efeee6', 2, 7]] : [] }), plain = asphalt({ width: 1.8, length: 9, px: 128, py: 1024, seed: 5, base: [118, 118, 118], cracks: 1 });
  const strip = lines => asphalt({ width: LINE, length: 9, px: 128, py: 1024, seed: 12, base: [114, 114, 115], cracks: 0, lines });
  return canvas(1024, 1024, g => { [lane, plain, strip([[LINE / 2, .15, '#efeee6']]), strip([[LINE / 2, .1, '#e2b33a']]), strip([[LINE / 2 - .11, .1, '#efeee6'], [LINE / 2 + .11, .1, '#efeee6']])].reduce((x, c) => (g.drawImage(c, x, 0), x + c.width), 0); });
}
// grass, soil and paving in grey; the colour comes from the kind of land
const soil = () => canvas(512, 512, (g, w, h) => { const A = tileNoise(w, h, 6, 6, 2), B = tileNoise(w, h, 24, 24, 5), r = rng(9), im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = 172 + (A[i] - .5) * 24 + (B[i] - .5) * 46 + (r() - .5) * 36; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, l = 3 + r() * 8; g.strokeStyle = r() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 5, y - l); g.stroke(); } });
const rgb = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const TONE = { [LAND.grass]: rgb('#8f9e60'), [LAND.wood]: rgb('#596f3e'), [LAND.town]: rgb('#aaa69b'), [LAND.water]: rgb('#6d8a90'), [LAND.farm]: rgb('#93a05c'), [LAND.open]: rgb('#8d9566') }, ROCK = rgb('#a8a297'), SOIL = rgb('#8a8a5e');

// ---- triangles in the making
class Sheet {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; }
  get n() { return this.P.length / 3; }
  // carry a cross-section along the rows. sec(row) -> [[d, height, u, shade or colour], ...] from left to right, or null for a gap
  sweep(rows, sec, len = 9, cap = false) {
    let was = -1, m = 0, run = 0; const { P, U, C, I } = this, shut = o => { const [a, b] = cap === true ? [0, m] : cap[0] < 0 ? [m + cap[0], m] : cap; for (let j = a + 1; j < b - 1; j++) I.push(o + a, o + j, o + j + 1); };
    for (const r of rows) { const q = sec(r); if (!q) { if (cap && was >= 0 && run > 1) shut(was); was = -1; run = 0; continue; } const o = P.length / 3; for (const [d, y, u, c = 1] of q) { P.push(r.x + r.nx * d, r.y + r.b * d + y, r.z + r.nz * d); U.push(u, r.v / len); if (c.length) C.push(c[0], c[1], c[2]); else C.push(c, c, c); }
      if (was >= 0 && m === q.length) for (let j = 0; j < m - 1; j++) I.push(was + j, was + j + 1, o + j, was + j + 1, o + j + 1, o + j); was = o; m = q.length; if (cap && !run && r !== rows[0]) shut(o); run++; }
    return this;
  }
  // a ready-made shape, turned and set down
  stamp(g, x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1, tone = null, normals = false) {
    const p = g.attributes.position.array, c = g.attributes.color?.array, u = g.attributes.uv?.array, nn = normals && g.attributes.normal.array, o = this.n, cs = Math.cos(yaw), sn = Math.sin(yaw), n = p.length / 3;
    for (let i = 0; i < n; i++) { const a = p[i * 3] * sx, b = p[i * 3 + 2] * sz; this.P.push(x + a * cs + b * sn, y + p[i * 3 + 1] * sy, z - a * sn + b * cs); this.U.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0); const t = tone || [1, 1, 1]; this.C.push((c ? c[i * 3] : 1) * t[0], (c ? c[i * 3 + 1] : 1) * t[1], (c ? c[i * 3 + 2] : 1) * t[2]); if (nn) this.N.push(nn[i * 3] * cs + nn[i * 3 + 2] * sn, nn[i * 3 + 1], -nn[i * 3] * sn + nn[i * 3 + 2] * cs); }
    const ix = g.index; if (ix) for (const i of ix.array) this.I.push(i + o); else for (let i = 0; i < n; i++) this.I.push(i + o);
  }
  quad(a, b, c, d, shade = 1, uv = [0, 0, 1, 0, 1, 1, 0, 1]) { const o = this.n, t = shade.length ? shade : [shade, shade, shade]; this.P.push(...a, ...b, ...c, ...d); this.U.push(...uv); for (let i = 0; i < 4; i++) this.C.push(...t); this.I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  geo() { const g = new THREE.BufferGeometry(), f = (n, a, w) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), w)); f('position', this.P, 3); f('uv', this.U, 2); f('color', this.C, 3); g.setIndex(this.I); if (this.N.length === this.P.length) f('normal', this.N, 3); else g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
const box = (w, h, d, c, x = 0, y = 0, z = 0) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, .08), pipe = (r0, r1, h, c, x = 0, y = 0, z = 0, n = 6) => tint(new THREE.CylinderGeometry(r0, r1, h, n, 1, true).translate(x, y + h / 2, z), c, .05);
const STEEL = '#b9bec0', GALV = [.80, .82, .83];
function shapes() {
  const arm = (f, h, l) => tint(new THREE.CylinderGeometry(.05, .07, l, 5, 1, true).rotateZ(Math.PI / 2 - f * .07).translate(f * l / 2, h + .05, 0), STEEL), head = (x, h) => box(.92, .11, .30, '#c9ccca', x, h, 0);
  return {
    twin: merge([pipe(.09, .16, 11.4, STEEL), arm(1, 11.3, 2.5), arm(-1, 11.3, 2.5), head(2.7, 11.45), head(-2.7, 11.45), box(.5, .5, .5, '#a8a69e', 0, .25, 0)]),
    side: merge([pipe(.09, .15, 11.0, STEEL), arm(1, 10.9, 2.9), head(3.1, 11.05)]), low: merge([pipe(.055, .095, 7.6, '#8f9598'), tint(new THREE.CylinderGeometry(.035, .045, 1.9, 5, 1, true).rotateZ(Math.PI / 2 - .12).translate(.9, 7.62, 0), '#8f9598'), box(.62, .10, .22, '#c9ccca', 1.95, 7.72, 0)]),
    post: box(.10, 1.05, .07, '#83888b', 0, .22, 0), nb: box(.14, 4.4, .14, '#5d666a', 0, 2.2, 0), pier: box(2.4, 1, 2.0, '#b1ada2', 0, .5, 0), pole: pipe(.035, .035, 1, '#8b8f92'), beam: box(1, 1, 1, '#737a7e'), marker: box(.10, .9, .10, '#e8e6dc', 0, .45, 0),
    phone: merge([box(.10, 1.5, .10, '#8b8f92', 0, .75, 0), box(.42, .62, .34, '#e07b1c', 0, 1.6, 0)]), trees: [0, 1, 2, 3].map(k => [treeCards(k, 2), treeCards(k, 2, true)]),
  };
}
const RAIL = [[0, .36], [.055, .42], [.055, .48], [0, .545], [.055, .61], [.055, .67], [0, .73]], RS = [.62, .95, 1, .7, 1, .95, .75];

// soft random patches, about one unit across
export function patches(seed) { const G = 64, r = rng(seed), a = new Float32Array(G * G).map(() => r()); return (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), p = (b, c) => a[(((c % G) + G) % G) * G + (((b % G) + G) % G)]; return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v; }; }
export { ART, LINE, RAIL, RS, GALV, STEEL, box, pipe, Sheet, clamp, mix };
export class Corridor {
  // boards(piece): road signs, supplied by the site. ahead / behind: metres kept built
  constructor(map, { night = false, ahead = 900, behind = 260, boards = null, sun = null, line = null, ends = null } = {}) {
    this.map = map; this.sun = sun; this.timed = line; this.ends = ends; this.night = night; this.ahead = ahead; this.behind = behind; this.boards = boards; this.group = new THREE.Group(); this.per = Math.round((map.lanes ? 200 : 160) / map.road.ds); this.count = map.road.closed ? map.chunks : Math.ceil((map.road.n - 1) / this.per); this.live = new Map(); this.work = null;
    this.S = shapes(); const leaf = texture(foliage(), { repeat: false, aniso: 4 }), con = texture(concrete()), road = texture(surface(!!map.lanes), { aniso: 16 }); road.wrapS = THREE.ClampToEdgeWrapping; this.maps = [leaf, con, road];
    this.M = {
      road: lam({ map: road, vertexColors: true }), inner: basic({ map: road, vertexColors: true }), conc: lam({ map: con, vertexColors: true, side: THREE.DoubleSide }), land: lam({ map: texture(soil()), vertexColors: true, side: THREE.DoubleSide, color: '#ffffff' }), solid: lam({ vertexColors: true, side: THREE.DoubleSide }),
      leaf: lam({ map: leaf, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true }), glass: lam({ color: '#7f9ba0', transparent: true, opacity: .40, side: THREE.DoubleSide, depthWrite: false }), lit: basic({ vertexColors: true, side: THREE.DoubleSide }), tube: basic({ map: con, vertexColors: true, side: THREE.DoubleSide }), shadow: basic({ color: '#0d141c', transparent: true, opacity: .46, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), pool: poolMat(undefined, map.lanes ? .42 : .34),
    }; this.M.land.color.setScalar(1.32); this.tall = 1.25; this.prepare(); if (!night) this.M.leaf.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  }
  // slip roads by the piece they pass through
  prepare() {
    const m = this.map, L = m.road.length, len = this.per * m.road.ds; if (!m.lanes) return; this.bins = Array.from({ length: this.count }, () => []);
    for (const r of m.ramps) { const S = r.P.map(p => p[0]), a = Math.floor(Math.min(...S) / len), b = Math.floor(Math.max(...S) / len); for (let c = a; c <= b; c++) { const k = this.index(clamp(c * len + 1, -L, 2 * L)); if (!this.bins[k].includes(r)) this.bins[k].push(r); } }
  }
  e(s) { return this.map.e(s); } sh(s) { return this.map.sh(s); } oe(s) { return this.map.oe(s); } os(s) { return this.map.os(s); }

  reachOn(rows, kind, name) { const a = new Set(); rows.forEach((r, i) => { if (kind[i] === name || (i && kind[i - 1] === name)) a.add(r); }); return a; }

  // ---- which pieces are wanted
  index(s) { const c = Math.floor(this.map.road.wrap(s) / this.map.road.ds / this.per); return this.map.road.closed ? c % this.count : Math.min(this.count - 1, c); }
  want(s, dir) { const len = this.per * this.map.road.ds, a = Math.ceil((dir > 0 ? this.behind : this.ahead) / len), b = Math.ceil((dir > 0 ? this.ahead : this.behind) / len), c = this.index(s), out = []; for (let k = 0; k <= Math.max(a, b); k++) for (const q of k ? [k * dir, -k * dir] : [0]) { if (q > b || q < -a) continue; const i = c + q; if (this.map.road.closed) out.push((i + this.count) % this.count); else if (i >= 0 && i < this.count) out.push(i); } return out; }
  prime(s, dir = 1) { for (const c of this.want(s, dir)) if (!this.live.has(c)) { const it = this.build(c); while (!it.next().done); } }
  // a little building every frame, never enough to be felt
  update(s, dir, budget = 3.2) {
    const list = this.want(s, dir), keep = new Set(list); for (const [c, g] of this.live) if (!keep.has(c)) { this.live.delete(c); this.drop(g); } if (this.work && !keep.has(this.work.c)) { if (this.work.g) this.drop(this.work.g); this.work = null; }
    const t0 = performance.now(); do { if (!this.work) { const c = list.find(c => !this.live.has(c)); if (c === undefined) return; this.work = { c, it: this.build(c) }; } const r = this.work.it.next(); if (r.value) this.work.g = r.value; if (r.done) this.work = null; } while (performance.now() - t0 < budget);
  }
  dispose() { for (const g of this.live.values()) this.drop(g); this.live.clear(); if (this.work?.g) this.drop(this.work.g); this.work = null; for (const m of Object.values(this.M)) { m.map?.dispose(); m.dispose(); } for (const q of Object.values(this.S).flat(2)) q.dispose?.(); }
  drop(g) { g.removeFromParent(); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); } }); }

  rows(c, step, pad = 0) {
    const m = this.map, R = m.road, i0 = c * this.per, end = R.closed ? i0 + this.per : Math.min(R.n - 1, i0 + this.per), out = [], O = this.O, two = !!m.lanes, v0 = Math.floor(i0 * R.ds / 9) * 9;
    for (let i = i0 - pad * step; i <= end + pad * step; i += step) { const q = R.closed ? (i + R.n) % R.n : clamp(i, 0, R.n - 1), s = i * R.ds, r = { i: q, s, v: s - v0, x: R.X[q] - O[0], y: R.Y[q] - O[1], z: R.Z[q] - O[2], tx: R.TX[q], tz: R.TZ[q], nx: -R.TZ[q], nz: R.TX[q], b: R.B[q] };
      if (!R.closed && i !== q) { r.x += r.tx * (i - q) * R.ds; r.z += r.tz * (i - q) * R.ds; }
      const f = (i - (i & 1)) * R.ds; if (two) { r.e = this.e(s); r.sh = this.sh(s); r.g = m.gap(s); r.up = m.lift(s); r.oe = this.oe(s); r.os = this.os(s); r.br = !!m.bridge(f); r.tun = !!m.tunnel(f); r.ob = !!m.oBridge(f); r.ot = !!m.oTunnel(f); r.gl = m.gapL[q - (q & 1)]; r.gr = m.gapR[q - (q & 1)]; } else { r.br = !!m.bridge(clamp(f, 0, R.length)); r.tun = false; } out.push(r); }
    return out;
  }
  // ---- one piece, in steps
  *build(c) {
    const m = this.map, R = m.road, i0 = c * this.per, mid = Math.min(R.n - 1, i0 + (this.per >> 1)), O = this.O = [R.X[mid], R.Y[mid], R.Z[mid]], g = new THREE.Group(), two = !!m.lanes, r = rng(c * 7919 + 13), k = { c, g, r, O, s0: i0 * R.ds, s1: Math.min(R.length, (i0 + this.per) * R.ds), signs: [], glow: [], studs: [], keep: [] }; g.position.set(...O);
    const sheet = {}, S = n => sheet[n] ||= new Sheet(), done = (...names) => { for (const n of names) { const h = sheet[n]; if (!h || !h.I.length) continue; const x = new THREE.Mesh(h.geo(), this.M[n]); x.receiveShadow = n === 'road' || n === 'conc'; if (n === 'glass' || n === 'pool' || n === 'shadow') x.renderOrder = n === 'glass' ? 3 : 2; x.matrixAutoUpdate = false; g.add(x); delete sheet[n]; } }; k.S = S; this.done = done; k.rows = this.rows(c, 1); k.half = this.rows(c, 2, 1);
    this.paving(k); done('road', 'inner'); yield g; this.O = O; this.edges(k); done('conc', 'glass', 'tube', 'lit'); yield g;
    this.O = O; this.ground(k); yield g; this.O = O; if (this.extras) { this.extras(k); done('road', 'conc', 'shadow'); yield g; this.O = O; } this.lamps(k); this.boards?.build(k, this); done('conc', 'solid', 'lit', 'pool'); yield g; this.O = O; this.trees(k); done('leaf', 'solid');
    if (k.glow.length) g.add(glows(k.glow, two ? 5.2 : 3.6, .85)); if (k.studs.length) { const e = studs(k.studs); g.add(e); k.g.userData.studs = e; } g.updateMatrixWorld(true); this.group.add(g); this.live.set(c, g);
  }
  // colour of the ground at a point: the kind of land, bare rock where it is steep, no two patches alike
  tone(kind, slope, x, z) { const v = .5 + .5 * Math.sin(x * .071 + z * .043) * Math.sin(z * .059 - x * .031), a = TONE[kind], t = clamp((slope - .95) * 2.0, 0, .9) * (kind === LAND.water ? 0 : 1), q = kind === LAND.town || kind === LAND.water ? 0 : v * .32, k = .86 + .24 * v; return [0, 1, 2].map(i => mix(mix(a[i], SOIL[i], q), ROCK[i], t) * k); }
  // small unevenness, so that no hillside is a flat board
  bump(x, z, off, kind) { return off < 3 ? 0 : (Math.sin(x * .23 + z * .11) * Math.sin(z * .19 - x * .07) + .6 * Math.sin(x * .061 - z * .083)) * Math.min(1, (off - 3) / 26) * (kind === LAND.town || kind === LAND.water ? .12 : 1.0); }
  walled(r, right, step) { return step > this.tall && !(right ? r.gr : r.gl) && this.map.at(right ? this.map.wallR : this.map.wallL, r.s) !== 1; }
  // one side of the ground from the road outwards: [offset, height over the road's reference line, kind, distance out]
  side(r, right, foot, lift = 0) {
    const m = this.map, sg = right ? 1 : -1, e = m.edge(r.s, right), out = [], near = m.column(r.s, 0, right); let step = near[1] - lift;
    const wall = this.walled(r, right, step); out.push([foot + (wall ? sg * (.24 + step * .06) : 0), near[1] + (wall ? .06 : 0), near[2], 0]); out.wall = wall; out.push([foot + sg * (wall ? .7 + step * .06 : 1.1), wall ? near[1] + .10 : mix(lift - .06, near[1], .35), near[2], .4]);
    for (let j = 0; j < 7; j++) { const [q, h, kind] = m.column(r.s, j, right), d = sg * Math.max(e + q, Math.abs(foot) + (wall ? .9 + step * .06 : 1.2) + j * .02), x = r.x + r.nx * d, z = r.z + r.nz * d; out.push([d, (kind === LAND.water && h + r.y + this.O[1] < 1.5 ? -2.4 - r.y - this.O[1] : h) + this.bump(x + this.O[0], z + this.O[2], q, kind), kind, q]); }
    const l = out[out.length - 1]; out.push([l[0] + sg * 1.5, l[1] - 24, l[2], l[3] + 1]); if (!right) out.reverse(); return out;
  }
  // rows of points [d, height, kind, out, joined to the next?] become one surface; pad rows only help the shading at the seams
  carpet(k, secs) {
    const S = new Sheet(), rows = k.half, cut = []; let was = null, wn = 0;
    // null in a list starts afresh; a `face` stands upright, in bare concrete
    secs.forEach((list, i) => { const r = rows[i]; if (!list) { was = null; return; } for (const sec of list) { if (!sec) { was = null; continue; } const o = S.n; sec.forEach(([d, h, kind], j) => { const x = r.x + r.nx * d, z = r.z + r.nz * d, a = sec[Math.max(0, j - 1)], b = sec[Math.min(sec.length - 1, j + 1)], sl = sec.face ? 3 : Math.abs(b[1] - a[1]) / Math.max(.4, Math.abs(b[0] - a[0])), c = sec.face ? [.40, .40, .37] : this.tone(kind < 0 ? LAND.open : kind, kind < 0 ? 2 : sl, x + this.O[0], z + this.O[2]); S.P.push(x, r.y + h, z); if (sec.face) S.U.push(d / 7, h / 7); else S.U.push((x + this.O[0] % 7) / 7, (z + this.O[2] % 7 + (sl > 1 ? h : 0)) / 7); S.C.push(...c); });
      if (was !== null && wn === sec.length) for (let j = 0; j < wn - 1; j++) if (sec[j][4] !== 0 && S.last[j][4] !== 0 && !sec.cut?.includes(j)) { const q = [was + j, was + j + 1, o + j, was + j + 1, o + j + 1, o + j]; S.I.push(...q); if (i > 1 && i < rows.length - 1) cut.push(...q); } was = o; wn = sec.length; S.last = sec; } });
    if (!S.I.length) return; const g = S.geo(); g.setIndex(cut); g.computeBoundingSphere(); if (!cut.length) return; const mesh = new THREE.Mesh(g, this.M.land); mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; k.g.add(mesh);
  }
  // light lying on the road under one lamp; its corners fall on the road's own, so the two surfaces never cross
  pool(k, S, s, d, [a, b], len, wide, lift) { const R = this.map.road, i0 = Math.floor((s - len / 2) / R.ds), n = Math.ceil(len / R.ds), w = 5, o = {}, base = S.n; for (let i = 0; i <= n; i++) for (let j = 0; j < w; j++) { const q = mix(a, b, j / (w - 1)), x = (i0 + i) * R.ds; this.at(k, x, q, o); S.P.push(o.x, o.y + .016 + (lift ? lift(x, o.b) : 0), o.z); S.U.push(.5 + (q - d) / wide, clamp(.5 + (x - s) / len, 0, 1)); S.C.push(1, 1, 1); } for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const p = base + i * w + j; S.I.push(p, p + 1, p + w, p + 1, p + w + 1, p + w); } }
  // trees and scrub on both sides. busy(x, z, r): something else stands there
  trees(k) {
    const m = this.map, r = k.r, S = k.S('leaf'), T = this.S.trees, o = {}, len = k.s1 - k.s0, night = this.night, keep = k.keep, tones = [[1, 1, 1], [.86, .92, .80], [1.05, .98, .86], [.78, .86, .74], [.95, .98, .88]], plant = (s, d, h, t, w = 1.12) => { this.at(k, s, d, o); const kind = m.kind(s, d), side = d > 0, off = Math.abs(d) - m.edge(s, side); const y = this.high(s, d, off, kind, o) - .3; for (const [a, b, q] of keep) if ((a - o.x) ** 2 + (b - o.z) ** 2 < (q + h * w * .45) ** 2) return false; const c = tones[r() * 5 | 0], v = night ? 1 : .92 + r() * .16; S.stamp(T[t][night ? 1 : 0], o.x, y, o.z, r() * 3.14, h * w, h, h * w, [c[0] * v, c[1] * v, c[2] * v], true); return true; };
    this.plant(k, plant); const boxes = this.near(k), hit = (x, z, q) => boxes.some(b => Math.abs((x - b[0]) * b[2] + (z - b[1]) * b[3]) < b[4] + q && Math.abs((x - b[0]) * -b[3] + (z - b[1]) * b[2]) < b[5] + q), take = { [LAND.wood]: .95, [LAND.grass]: .42, [LAND.open]: .5, [LAND.town]: .10, [LAND.farm]: .14, [LAND.water]: 0 };
    for (const right of [false, true]) for (let i = 0, n = Math.round(len * this.density); i < n; i++) { const s = k.s0 + r() * len, R0 = m.reach(s, right), out = 3.5 + r() ** 1.7 * (Math.min(R0, this.deep) - 3.5); if (out > R0) continue; const d = (right ? 1 : -1) * (m.edge(s, right) + out), kind = m.kind(s, d); if (r() > take[kind] * (out < 10 ? 1 : .85) || this.busy(k, s, d) || out < 12 && this.boards?.hides(s, d)) continue; const g0 = m.ground(s, d), g1 = m.ground(s, d + (right ? 2 : -2)); if (Math.abs(g1 - g0) > 3.2) continue; this.at(k, s, d, o); if (hit(o.x, o.z, 2.2)) continue; const t = r() < .36 ? 0 : r() < .55 ? 1 : 2, h = (4.6 + r() * 5.4) * (out < 9 ? .82 : out > 60 ? 1.25 : 1); plant(s, d, h, t, t === 2 ? .72 : 1.12); }
  }
  high(s, d, off, kind, o) { const x = o.x + this.O[0], z = o.z + this.O[2], y = this.map.road.at(s, 0, this.q ||= {}).y - this.O[1]; return y + this.map.ground(s, d) + this.bump(x, z, off, kind); }
  // buildings near this piece: [x, z, axis, half extents]
  near(k) { const m = this.map; if (!m.boxBins) { m.boxBins = new Map(); for (const b of m.box) { const q = `${Math.floor(b.x / 250)},${Math.floor(b.z / 250)}`; if (!m.boxBins.has(q)) m.boxBins.set(q, []); m.boxBins.get(q).push(b); } } const out = [], [x, , z] = k.O, cx = Math.floor(x / 250), cz = Math.floor(z / 250); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const b of m.boxBins.get(`${cx + i},${cz + j}`) || []) out.push([b.x - x, b.z - z, b.ax, b.az, b.l / 2, b.w / 2]); return out; }
  at(k, s, d, o = {}) { this.map.road.at(s, d, o); o.x -= k.O[0]; o.y -= k.O[1]; o.z -= k.O[2]; return o; }
}
