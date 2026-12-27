// The mountain road: a closed lane-and-a-half loop cut into a hillside above the sea.
import * as THREE from '../../vendor/three/three.module.min.js';
import { makeRoad } from './sites.js';
import { asphalt, grass, shotcrete, foliage, signs, signCard, texture, rng } from './paint.js';
import { lam, basic, smooth, ribbon, runs, merge, tint, instances, treeCards } from './build.js';
import { pools, glows, studs, harbour } from './night.js';

const SUMMIT = [505, -420, 176], HALF = 3.9;
export function buildTouge({ night = false } = {}) {
  const road = makeRoad('touge'), N = road.n, group = new THREE.Group(), r = rng(7), keep = [];
  const n2 = (() => { const G = 64, a = new Float32Array(G * G).map(() => r()); return (x, z) => { x = ((x % G) + G) % G; z = ((z % G) + G) % G; const i = x | 0, j = z | 0, f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), p = (b, c) => a[(c % G) * G + (b % G)]; return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v; }; })();
  const fbm = (x, z) => n2(x * .010, z * .010) * .55 + n2(x * .027 + 9, z * .027) * .28 + n2(x * .071, z * .071 + 5) * .17;
  // the hill as it was before the road: a cone falling to the sea, pulled towards the road's own height nearby
  const S = []; for (let i = 0; i < N; i += 12) S.push([road.X[i], road.Z[i], road.Y[i]]);
  const hill = (x, z, dist) => {
    let w = 0, y = 0; for (const [a, b, c] of S) { const q = 1 / (((a - x) ** 2 + (b - z) ** 2 + 300) ** 1.6); w += q; y += q * c; } y /= w;
    const d = Math.hypot(x - SUMMIT[0], z - SUMMIT[1]), cone = SUMMIT[2] * Math.exp(-((d / 520) ** 2)) - 4 + (fbm(x, z) - .5) * 74; return y + (cone - y) * smooth(8, 130, dist) + (fbm(x * 3, z * 3) - .5) * 9 * smooth(8, 40, dist);
  };
  // on each side: how high the hill stands over the road 17 m out decides wall, verge or railing
  const bank = [0, 1].map(k => { const sg = k ? 1 : -1, h = new Float32Array(N), f = new Float32Array(N); for (let i = 0; i < N; i++) { const x = road.X[i] - road.TZ[i] * 17 * sg, z = road.Z[i] + road.TX[i] * 17 * sg, near = road.locate(x, z); h[i] = hill(x, z, Math.abs(near.d)) - road.Y[i]; }
    for (let q = 0; q < 3; q++) { const g = h.slice(); for (let i = 0; i < N; i++) { let t = 0; for (let j = -7; j <= 7; j++) t += g[(i + j + N) % N]; h[i] = t / 15; } }
    for (let i = 0; i < N; i++) f[i] = Math.max(0, Math.min(7, (h[i] - .6) * 1.7)); return { h, wall: f }; });
  const drop = (k, i) => bank[k].h[i] < .4;
  const heightAt = (x, z, hint) => { const o = road.locate(x, z, hint), a = Math.abs(o.d), k = o.d > 0 ? 1 : 0, h = bank[k].wall[o.i], base = road.Y[o.i] + road.B[o.i] * Math.max(-6, Math.min(6, o.d)), top = 5.6 + .55 * h;
    if (a < top + (h > .4 ? 1.6 : .4)) return { y: base - .55, a, o }; const t = smooth(top, top + 46, a), lo = base + (h > .4 ? h : -.25 - Math.min(5, (a - top) * .16)); return { y: lo + (hill(x, z, a) - lo) * t, a, o }; };

  // ---- ground
  const X0 = -330, X1 = 1010, Z0 = -640, Z1 = 520, step = 6.5, nx = Math.round((X1 - X0) / step), nz = Math.round((Z1 - Z0) / step), H = new Float32Array((nx + 1) * (nz + 1)), pos = [], uv = [], col = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + (X1 - X0) * i / nx, z = Z0 + (Z1 - Z0) * j / nz, q = heightAt(x, z), k = j * (nx + 1) + i; H[k] = q.y; pos.push(x, q.y, z); uv.push(x / 7, z / 7);
    const f = fbm(x * 2.3 + 40, z * 2.3), wood = smooth(9, 30, q.a); c.set('#e6e3b8').lerp(c2.set('#a9b884'), Math.max(0, wood * .85 + (f - .5) * .9)); if (q.y < 3) c.lerp(c2.set('#e8d9b4'), smooth(3, -1, q.y)); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  const grassT = texture(grass()), grassM = lam({ map: grassT, vertexColors: true }); grassM.color.setScalar(1.28); const land = new THREE.Mesh(tg, grassM); land.receiveShadow = true; group.add(land);
  const ground = (x, z) => { const fx = (x - X0) / (X1 - X0) * nx, fz = (z - Z0) / (Z1 - Z0) * nz, i = Math.max(0, Math.min(nx - 1, fx | 0)), j = Math.max(0, Math.min(nz - 1, fz | 0)), u = fx - i, v = fz - j, k = j * (nx + 1) + i; return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + nx + 1] - H[k]) * v : H[k + nx + 2] + (H[k + nx + 1] - H[k + nx + 2]) * (1 - u) + (H[k + 1] - H[k + nx + 2]) * (1 - v); };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), basic({ color: night ? '#0b1322' : '#7ea6b8' })); sea.position.set(300, -1, 0); group.add(sea); if (night) group.add(harbour(300, -60));

  // ---- shade: sunlight blocked by trees on the sunny side, painted into the road's vertex colours
  const shade = (i, d) => { const k = fbm(road.X[i] * 6 + d * 9, road.Z[i] * 6 - d * 7), side = smooth(-.1, .7, (road.TX[i] * -.36 - road.TZ[i] * -.46)); return 1 - (.10 + .30 * side) * smooth(.44, .60, k); };
  // ---- the road
  const W = HALF * 2, roadT = texture(asphalt({ width: W, length: 8, gutter: .22, tracks: [[1.25, .42], [2.75, .42], [5.05, .42], [6.55, .42]], lines: [[HALF - .13, .1, '#efeee6'], [HALF + .13, .1, '#efeee6'], [.42, .1, '#e2b33a'], [W - .42, .1, '#e2b33a']] }));
  const cols = [-HALF, -2.6, -1.3, 0, 1.3, 2.6, HALF], road3 = new THREE.Mesh(ribbon(road, i => cols.map(d => [d, 0, (d + HALF) / W, shade(i, d)])), lam({ map: roadT, vertexColors: true })); road3.receiveShadow = true; group.add(road3);
  // verge, kerb and slope
  const concT = texture(shotcrete()), verge = [], kerb = [], wall = [];
  for (const k of [0, 1]) { const sg = k ? 1 : -1, flip = !k;
    verge.push(ribbon(road, i => { const h = bank[k].wall[i], t = fbm(road.X[i], road.Z[i] * 2) * .3; return [[sg * HALF, .02, HALF / 7, .8], [sg * 4.4, .05 + t * .1, 4.4 / 7, .86], [sg * 5.3, drop(k, i) ? -.04 : .10, 5.3 / 7, .8], [sg * (6.4 + .55 * h), h > .4 ? h * .3 : -.45, 6.4 / 7, .75], [sg * (8.4 + .55 * h), h > .4 ? h * .3 : -1.7, 8.4 / 7, .6]]; }, { vLen: 7, flip }));
    kerb.push(ribbon(road, () => [[sg * (HALF - .02), 0, 0, .7], [sg * (HALF - .01), .11, .02, 1], [sg * (HALF + .16), .12, .05, 1], [sg * (HALF + .17), 0, .07, .6]], { flip }));
    for (const [a, b] of runs(N, i => bank[k].wall[i] > .7, 5)) wall.push(ribbon(road, (i, s) => { const e = Math.min(1, (s / road.ds - a) / 3, (b - s / road.ds) / 3), h = bank[k].wall[i] * Math.max(.02, e) + (n2(i * .31, k * 9) - .5) * .5 * e; return [[sg * 4.75, -.1, 0, .72], [sg * 4.8, .06, .02, .85], [sg * (5.0 + .16 * h), h * .32, h * .34 / 8, .96], [sg * (5.1 + .36 * h), h * .68, h * .72 / 8, 1], [sg * (5.2 + .55 * h), h, h * 1.1 / 8, 1.02], [sg * (6.0 + .55 * h), h + .16, h * 1.1 / 8 + .1, .8], [sg * (13 + .55 * h), h + .5, h * 1.1 / 8 + .8, .6]]; }, { from: a, to: b, flip })); }
  const add = (geo, mat, cast) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = !!cast; group.add(m); return m; };
  add(merge(verge), grassM); add(merge(kerb), lam({ map: concT, vertexColors: true })); add(merge(wall), lam({ map: concT, vertexColors: true, side: THREE.DoubleSide }));
  // ---- crash barrier on the open side
  const beam = [], posts = [], railAt = 4.52; for (const k of [0, 1]) { const sg = k ? 1 : -1;
    for (const [a, b] of runs(N, i => drop(k, i) || bank[k].wall[i] < .7, 3)) { const p = [[0, .36], [.055, .42], [.055, .48], [.0, .545], [.055, .61], [.055, .67], [0, .73]]; beam.push(ribbon(road, (i, s) => { const e = Math.min(1, (s / road.ds - a) / 2.5, (b - s / road.ds) / 2.5); return p.map(([o, y], q) => [sg * (railAt - o + (1 - e) * .35), y - (1 - e) * .5, 0, [.62, .95, 1, .7, 1, .95, .75][q]]); }, { from: a, to: b, flip: !k }));
      for (let i = a; i <= b; i += 2) { const q = ((i % N) + N) % N, d = sg * (railAt + .09), x = road.X[q] - road.TZ[q] * d, z = road.Z[q] + road.TX[q] * d; posts.push([x, road.Y[q] + road.B[q] * d - .3, z, Math.atan2(-road.TX[q], -road.TZ[q])]); } } }
  add(merge(beam), lam({ color: '#b4b9bc', vertexColors: true, side: THREE.DoubleSide })); const pg = new THREE.BoxGeometry(.10, 1.05, .07).translate(0, .5, 0); group.add(instances(pg, lam({ color: '#83888b' }), posts));
  // ---- lettering, warning boards, start line
  const signT = texture(signs(), { repeat: false }), signM = lam({ map: signT, side: THREE.DoubleSide, alphaTest: .4, color: new THREE.Color().setScalar(night ? 2 : 1) }), paintM = lam({ map: signT, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), S3 = [], P3 = [], bars = [];
  const keepClear = [], put = (geo, s, d, y, turn = 0, list = S3) => { const a = road.at(s, d); geo.rotateY(a.yaw + turn); geo.translate(a.x, a.y + y, a.z); list.push(geo); if (list === S3) keepClear.push([a.x, a.z]); return a; }, hides = (x, z, w) => keepClear.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < w * w);
  const flat = (n, w, l, s, d) => { const g = signCard(n, w, l).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = road.at(s - P.getZ(i), d + P.getX(i)); P.setXYZ(i, a.x, a.y + .012, a.z); } g.computeVertexNormals(); P3.push(g); };
  const R = i => 1 / Math.max(1e-4, Math.abs(road.K[i])), tight = runs(N, i => R(i) < 62, 6);
  for (const [a, b] of tight) { const mid = ((a + b) / 2 | 0), turn = Math.sign(road.K[((mid % N) + N) % N]), out = -turn;          // + = bends right, boards stand on the left
    for (let i = a + 3; i <= b; i += 6) { const g = signCard('chev', .62, .62); if (turn < 0) g.scale(-1, 1, 1); const s = i * road.ds; put(g, s, out * 4.95, 1.18, out * -.5); const c = new THREE.CylinderGeometry(.03, .03, 1.1, 6).translate(0, .5, -.045); put(tint(c, '#8b8f92'), s, out * 4.95, 0, out * -.5, bars); }
    flat('slow', 2.0, 5.2, (a * road.ds) - 26, -1.9); flat('slow', 2.0, 5.2, (b * road.ds) + 26, 1.9); const G = P3[P3.length - 1], U = G.attributes.uv, tmp = [0, 1, 2, 3].map(i => [U.getX(i), U.getY(i)]); [3, 2, 1, 0].forEach((k, i) => U.setXY(i, ...tmp[k]));
    put(signCard('bend', .9, .9), a * road.ds - 44, -4.9, 2.2, .06); put(tint(new THREE.CylinderGeometry(.035, .035, 2.4, 6).translate(0, 1.1, -.05), '#8b8f92'), a * road.ds - 44, -4.9, 0, 0, bars); }
  flat('check', 7.36, .9, 6, 0); put(signCard('limit', .7, .7), 24, -4.9, 2.2); put(tint(new THREE.CylinderGeometry(.035, .035, 2.5, 6).translate(0, 1.1, -.05), '#8b8f92'), 24, -4.9, 0, 0, bars);
  add(merge(S3), signM); const pm = add(merge(P3), paintM); pm.renderOrder = 1; add(merge(bars), lam({ vertexColors: true }));
  // ---- lamp posts: only at the bends and by the start line, as on most hill roads here
  const lamps = []; { const pole = tint(new THREE.CylinderGeometry(.055, .095, 7.6, 8).translate(0, 3.8, 0), '#8f9598'), arm = tint(new THREE.CylinderGeometry(.035, .045, 1.9, 6).rotateZ(Math.PI / 2 - .12).translate(-.9, 7.62, 0), '#8f9598'), head = tint(new THREE.BoxGeometry(.62, .10, .22).translate(-1.95, 7.72, 0), '#c9ccca'), L = [], at = [-22, 12];
    for (const [a, b] of tight) { const l = (b - a) * road.ds, n = Math.max(1, Math.round(l / 34)); for (let j = 0; j < n; j++) at.push(a * road.ds + (j + .5) / n * l); }
    for (const s of at.map(s => road.wrap(s)).sort((a, b) => a - b)) { const i = Math.round(s / road.ds) % N, k = drop(1, i) || bank[1].wall[i] < 2 ? 1 : 0, a = road.at(s, k ? 5.0 : -5.0), h = road.at(s, k ? 3.05 : -3.05); L.push([a.x, a.y - .1, a.z, a.yaw + (k ? 0 : Math.PI)]); lamps.push({ s, d: k ? 3.05 : -3.05, x: h.x, y: a.y + 7.62, z: h.z }); }
    group.add(instances(merge([pole, arm, head]), lam({ vertexColors: true }), L));
    if (night) { group.add(pools(road, lamps.map(l => [l.s, l.d]), HALF), glows(lamps.map(l => [l.x, l.y - .08, l.z]), 3.6, .9), instances(new THREE.BoxGeometry(.5, .03, .18), basic({ color: '#ffe2b4', fog: false }), lamps.map(l => [l.x, l.y - .07, l.z, road.at(l.s).yaw]))); } }
  const lampAt = (s, o = {}) => { let b = null, m = 1e9; for (const l of lamps) { let d = l.s - s; d -= Math.round(d / road.length) * road.length; if (Math.abs(d) < Math.abs(m)) { m = d; b = l; } } return Object.assign(o, b, { ds: m }); };
  // ---- cat's eyes along the centre line, reflectors on the barrier: red on the left, amber on the right
  let shine = null; if (night) { const E = []; for (let s = 4; s < road.length; s += 9) { const p = road.at(s, 0); E.push([p.x, p.y + .03, p.z, '#ffffff']); } for (let i = 0; i < N; i += Math.round(12 / road.ds)) for (const k of [0, 1]) if (drop(k, i) || bank[k].wall[i] < .7) { const p = road.at(i * road.ds, (k ? 1 : -1) * 4.44); E.push([p.x, p.y + .64, p.z, k ? '#ffa42e' : '#ff3a2a']); } shine = studs(E); group.add(shine); }
  // ---- trees and scrub, thinned where the view opens out
  const leafT = texture(foliage(), { repeat: false, aniso: 4 }), leafM = (night ? lam : basic)({ map: leafT, alphaTest: .42, side: THREE.DoubleSide }), T = [[], [], [], []], tones = ['#ffffff', '#dfe6d4', '#fff6e2', '#cbd8c4', '#eef2e2'];
  const view = s => Math.sin(s * .0085 + 1.3) > .45 || Math.sin(s * .021) > .86; const o = {};
  for (let i = 0; i < 6600; i++) { const near = i < 3000; let x, z, a; if (near) { const s = r() * road.length, d = (r() < .5 ? -1 : 1) * (7.4 + r() ** 1.8 * 46); const p = road.at(s, d); x = p.x; z = p.z; } else { x = X0 + 30 + r() * (X1 - X0 - 60); z = Z0 + 30 + r() * (Z1 - Z0 - 60); }
    road.locate(x, z, -1, o); a = Math.abs(o.d); const k = o.d > 0 ? 1 : 0, w = bank[k].wall[o.i]; if (a < 6.9 + .55 * w + (w > .7 ? .8 : 0)) continue; const y = ground(x, z); if (y < 1.5) continue; if (drop(k, o.i) && a < 34 && view(o.s) && y > road.Y[o.i] - 13) continue;
    const t = r() < .36 ? 0 : r() < .55 ? 1 : 2, h = (4.6 + r() * 5.2) * (a < 12 ? .8 : a > 70 ? .82 : 1); if (near && hides(x, z, h * (t === 2 ? .36 : .56) + .5)) continue; T[t].push([x, y - .35, z, r() * 3.14, h * (t === 2 ? .72 : 1.12), h, h * (t === 2 ? .72 : 1.12), tones[r() * 5 | 0]]); }
  for (let s = 0; s < road.length; s += 1.5) for (const k of [0, 1]) { if (r() < .28) continue; const i = Math.round(s / road.ds) % N, w = bank[k].wall[i], d = (k ? 1 : -1) * (w > .7 ? 5.6 + .55 * w + r() * 1.2 : 5.5 + r() * 1.8), p = road.at(s + r(), d); const h = .7 + r() * 1.2 + (w > .7 ? .5 : 0); if (hides(p.x, p.z, h * .95 + .2)) continue; T[3].push([p.x, (w > .7 ? road.Y[i] + road.B[i] * d + w + .05 : p.y - .3) - .1, p.z, r() * 3.14, h * 1.9, h, h * 1.9, tones[r() * 5 | 0]]); }
  T.forEach((l, k) => group.add(instances(treeCards(k, k === 3 ? 2 : 3, night), leafM, l)));
  return { road, group, sky: night ? 'night' : 'day', lampAt, studs: shine, lim: 3.62, spawn: { s: -14, d: -1.85 }, ground, lane: -1.85, shadowPlane: true };
}
