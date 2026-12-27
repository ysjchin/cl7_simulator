// Expressway at dusk: three lanes and a hard shoulder each way, housing estates behind the noise barriers.
import * as THREE from '../../vendor/three/three.module.min.js';
import { makeRoad } from './sites.js';
import { asphalt, grass, shotcrete, concrete, foliage, towers, lightPool, glow, signs, signCard, texture, rng } from './paint.js';
import { lam, basic, smooth, ribbon, merge, tint, instances, treeCards } from './build.js';
import { Fleet } from './cars.js';
import { studs } from './night.js';

export const LANES = [-3.125, .525, 4.175];                               // left to right, lane centres
export const RUN = { s: 240 };                                            // standing-start line
export function buildHighway({ traffic, night = false } = {}) {
  const road = makeRoad('highway'), N = road.n, group = new THREE.Group(), r = rng(11), L = -8.1, R = 6.9, W = R - L;
  const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; if (order) m.renderOrder = order; group.add(m); return m; };
  const lane = x => x - L, roadT = texture(asphalt({ width: W, length: 18, tracks: LANES.flatMap(c => [[lane(c - .75), .4], [lane(c + .75), .4]]), base: [88, 89, 94], seed: 9,
    lines: [[lane(-4.95), .15, '#efeee6'], [lane(-1.3), .12, '#efeee6', 2, 7], [lane(2.35), .12, '#efeee6', 2, 7], [lane(6.0), .15, '#efeee6']] })), roadM = lam({ map: roadT });
  add(ribbon(road, () => [L, -4, 0, 4, R].map(d => [d, 0, (d - L) / W]), { vLen: 18 }), roadM);
  const M0 = 8.3, M1 = M0 + W; add(ribbon(road, () => [M0, M0 + 5, M0 + 10, M1].map(d => [d, 0, 1 - (d - M0) / W]), { vLen: 18 }), roadM);
  // warm pools under the lamps
  const pool = basic({ map: texture(lightPool(night ? ['255,206,150', '255,190,130', '255,176,112'] : undefined)), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .62, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: true });
  add(ribbon(road, () => [L, 0, R].map(d => [d, .01, (d - L) / W]), { vLen: 40 }), pool, 2); add(ribbon(road, () => [M0, M0 + 7, M1].map(d => [d, .01, 1 - (d - M0) / W]), { vLen: 40 }), pool, 2);
  // median barrier, outer parapets
  const conc = lam({ map: texture(concrete()), vertexColors: true, side: THREE.DoubleSide }), wallAt = (d, sg) => ribbon(road, () => [[d - sg * .30, 0, 0, .7], [d - sg * .22, .09, .05, .85], [d - sg * .10, .33, .15, .95], [d - sg * .07, .84, .4, 1], [d + sg * .07, .84, .45, 1.05], [d + sg * .10, .33, .7, .8], [d + sg * .3, 0, .8, .6]], { vLen: 4, flip: sg < 0 });
  add(merge([wallAt(7.6, 1), wallAt(L - .45, -1), wallAt(M1 + .45, 1)]), conc);
  // ground either side
  const grassT = texture(grass()), H = (i, k) => 1.2 * Math.sin(i * .021 + k * 2) + .8 * Math.sin(i * .047 + k);
  const side = k => ribbon(road, i => { const g = k ? 1 : -1, e = k ? M1 + .7 : -L + .7; return [[g * e, .05, 0, .9], [g * (e + 7), .5 + H(i, k) * .5, 1, .95], [g * (e + 24), 1 + H(i, k), 3.4, .8], [g * (e + 70), .5, 10, .7], [g * (e + 230), -2, 33, .6]]; }, { vLen: 7, flip: !k });
  add(merge([side(0), side(1)]), lam({ map: grassT, vertexColors: true, color: '#a9b0a4' })); const base = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), lam({ color: '#4a5148' })); base.position.y = -9; group.add(base);
  // noise barrier: posts, tinted panels
  const nb = [[120, 330], [640, 980], [1240, 1500]], panelM = lam({ color: '#6e8f94', transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false }), pan = [], post = []; for (const [a, b] of nb) { pan.push(ribbon(road, () => [[L - .62, .8, 0], [L - .62, 3.7, .6], [L - .1, 4.5, 1]], { from: a, to: b })); for (let i = a; i <= b; i++) { const p = road.at(i * road.ds, L - .66); post.push([p.x, p.y, p.z, p.yaw]); } } add(merge(pan), panelM, 3); group.add(instances(merge([tint(new THREE.BoxGeometry(.12, 3.8, .12).translate(0, 1.9, 0), '#5d666a')]), lam({ vertexColors: true }), post));
  // lamps down the middle
  const post2 = [], heads = [], v = new THREE.Vector3(); for (let s = 20; s < road.length - 10; s += 40) { const p = road.at(s, 7.6); post2.push([p.x, p.y, p.z, p.yaw]); for (const o of [-2.6, 2.6]) { const q = road.at(s, 7.6 + o); heads.push(q.x, q.y + 11.1, q.z); } }
  const grey = '#7b8286', lampG = merge([tint(new THREE.CylinderGeometry(.09, .15, 11, 8).translate(0, 5.5, 0), grey), ...[-1, 1].map(f => tint(new THREE.CylinderGeometry(.05, .06, 2.6, 6).rotateZ(Math.PI / 2 - f * .06).translate(f * 1.3, 11.05, 0), grey))]); group.add(instances(lampG, lam({ vertexColors: true }), post2));
  group.add(instances(new THREE.BoxGeometry(.9, .10, .32), basic({ color: '#ffd9a4', fog: false }), post2.flatMap(p => [-2.6, 2.6].map(o => { const c = Math.cos(p[3]), q = Math.sin(p[3]); return [p[0] + c * o, p[1] + 11.1, p[2] - q * o, p[3]]; }))));
  const points = (pos, colour, size, op = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowT, color: colour, size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op, fog: true })); m.frustumCulled = false; m.renderOrder = 5; group.add(m); return m; }; const glowT = texture(glow(), { repeat: false }); points(heads, '#ffb469', 5.2, .8);
  // housing estates: slabs and crosses in groups, windows lit
  const kinds = [[ [172, 160, 150], 4 ], [ [150, 166, 172], 8 ], [ [188, 170, 140], 15 ]].map(([c, q]) => basic({ map: texture(towers(1, q, c)), color: night ? '#b4b8c8' : '#ffffff' }));
  const box = (w, h, d, x = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z), U = g.attributes.uv, Nn = g.attributes.normal; for (let i = 0; i < U.count; i++) { const side = Math.abs(Nn.getX(i)) > .5 ? d : w; if (Nn.getY(i) > .5) U.setXY(i, .01, .995); else U.setXY(i, U.getX(i) * side / 24, U.getY(i) * h / 46); } return g; };
  const shapes = [merge([box(40, 104, 15), box(8, 109, 8)]), merge([box(34, 118, 11), box(11, 118, 34), box(9, 124, 9)]), merge([box(24, 92, 20), box(10, 97, 10)])], put = shapes.map(() => []);
  for (let e = 0; e < 17; e++) { const s0 = (e + r() * .5) / 17 * road.length, k = r() * 3 | 0, g = r() < .56 ? -1 : 1, d0 = g < 0 ? -(78 + r() * 120) : 96 + r() * 110, n = 3 + (r() * 5 | 0), yaw = r() * .6; for (let q = 0; q < n; q++) { const p = road.at(s0 + (q % 4) * 58 + r() * 8, d0 + g * (q > 3 ? 62 : 0) + r() * 10); put[k].push([p.x, p.y - 6, p.z, p.yaw + yaw, 1, .82 + r() * .4, 1, ['#ffffff', '#e4e6ee', '#fff0e0'][r() * 3 | 0]]); } }
  shapes.forEach((g, k) => group.add(instances(g, kinds[k], put[k])));
  // trees along the verge
  const leafM = lam({ map: texture(foliage(), { repeat: false, aniso: 4 }), alphaTest: .42, side: THREE.DoubleSide, color: '#8d9a94' }), T = [[], [], [], []]; for (let i = 0; i < 1500; i++) { const g = r() < .6 ? 0 : 1, e = g ? M1 + .7 : -L + .7, d = e + 3.4 + r() ** 1.6 * 48, s = r() * road.length, p = road.at(s, (g ? 1 : -1) * d), t = r() * 3 | 0, h = 5 + r() * 6; T[t].push([p.x, p.y - .2 + .5, p.z, r() * 3, h * 1.1, h, h * 1.1]); } for (let s = 0; s < road.length; s += 3.2) { const p = road.at(s, -(-L + 2.0 + r())); T[3].push([p.x, p.y - .15, p.z, r() * 3, 3, 1.5 + r(), 3]); }
  T.forEach((l, k) => group.add(instances(treeCards(k, 2, night), leafM, l)));
  // gantries, start line and the 400 m board
  const signT = texture(signs(), { repeat: false }), signM = new THREE.MeshLambertMaterial({ map: signT, emissive: '#ffffff', emissiveMap: signT, emissiveIntensity: .42, side: THREE.DoubleSide }), steel = [], face = [], paint = [];
  const stand = (g, s, d, y, list) => { const a = road.at(s, d); g.rotateY(a.yaw); g.translate(a.x, a.y + y, a.z); list.push(g); };
  for (const s of [900, 2300, 3900, 5400]) { for (const d of [L - 1, 7.6]) stand(tint(new THREE.BoxGeometry(.4, 7.4, .4).translate(0, 3.7, 0), '#6d7478'), s, d, 0, steel); for (const y of [6.3, 7.3]) stand(tint(new THREE.BoxGeometry(17, .22, .22), '#6d7478'), s, (L - 1 + 7.6) / 2, y, steel); for (let x = -8; x < 8; x += 2) stand(tint(new THREE.BoxGeometry(.1, 1.1, .1).rotateZ(.7).translate(x, 6.8, 0), '#6d7478'), s, (L - 1 + 7.6) / 2, 0, steel); stand(signCard('gantryA', 6.4, 3.2), s - .4, -1.9, 6.9, face); stand(signCard('gantryB', 5.4, 2.7), s - .4, 4.4, 6.9, face); }
  stand(signCard('dist', 3.2, .8), RUN.s + 400, L - .6, 2.1, face); stand(tint(new THREE.BoxGeometry(.1, 2.4, .1).translate(0, 1.2, -.05), '#6d7478'), RUN.s + 400, L - .6, 0, steel);
  const strip = (s, l) => { const a = ribbon(road, i => [-4.8, 0, 5.85].map(d => [d, .012, 0]), { from: 0, to: 1 }), P = a.attributes.position; [[s, -4.8], [s, 0], [s, 5.85], [s + l, -4.8], [s + l, 0], [s + l, 5.85]].forEach(([q, d], i) => { const p = road.at(q, d); P.setXYZ(i, p.x, p.y + .012, p.z); }); a.computeVertexNormals(); paint.push(a); }; strip(RUN.s, .35); strip(RUN.s + 400, .35);
  add(merge(steel), lam({ vertexColors: true })); add(merge(face), signM); add(merge(paint), lam({ color: '#efeee6', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
  // road studs: white between lanes, red along the hard shoulder, amber by the median
  const eyes = []; for (let s = 6; s < road.length; s += 18) for (const [d, c] of [[-1.3, '#ffffff'], [2.35, '#ffffff'], [-4.95, '#ff3a2a'], [6.0, '#ffa42e']]) { const p = road.at(s, d); eyes.push([p.x, p.y + .03, p.z, c]); } const shine = studs(eyes); group.add(shine);
  const lampAt = (s, o = {}) => { const n = Math.max(0, Math.round((road.wrap(s) - 20) / 40)), t = Math.min(20 + n * 40, road.length - 12), p = road.at(t, 5, o); p.y += 11.1; p.ds = t - road.wrap(s); return p; };
  let fleet = null; const update = o => { const l = o.s?.others; if (!l) return; if (!fleet) { fleet = new Fleet(l, glowT); group.add(fleet.group); } fleet.update(road); };
  return { road, group, traffic: !!traffic, update, sky: night ? 'night' : 'dusk', lampAt, studs: shine, lim: [-7.1, 6.2], lanes: LANES, lane: LANES[1], spawn: { s: RUN.s - 2.6, d: LANES[1] }, points, glowT, twoWay: { from: M0, lanes: [M0 + 2.7, M0 + 6.4, M0 + 10] } };
}
