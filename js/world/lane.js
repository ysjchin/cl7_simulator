// The practice street: an old uphill road with a masonry wall and banyans on the left, workshops on the
// right. A 60 m piece repeats for ever, sheared to whatever gradient is asked for.
import * as THREE from '../../vendor/three/three.module.min.js';
import { LANE } from './sites.js';
import { asphalt, paving, masonry, facades, facadeLights, foliage, texture, rng, FONT, ZH, canvas } from './paint.js';
import { poolMat, glows, studs } from './night.js';
import { lam, basic, merge, tint, instances, treeCards } from './build.js';
import { loadProps, put } from './props.js';

const P = LANE.period, COPIES = 7, HALF = 3.7;
const plane = (w, h, u = 1, v = 1, u0 = 0, v0 = 0) => { const g = new THREE.PlaneGeometry(w, h), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, u0 + U.getX(i) * u, v0 + U.getY(i) * v); return g; };
const box = (w, h, d, c, x, y, z, dy = .12) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, dy);
export function buildLane({ slope = 0, night = false } = {}) {
  const group = new THREE.Group(), slide = new THREE.Group(), r = rng(3); group.add(slide);
  const add = (geo, mat, { shadow = true, order = 0, near } = {}) => { const m = new THREE.InstancedMesh(geo, mat, near || COPIES), M = new THREE.Matrix4(); for (let i = 0; i < m.count; i++) m.setMatrixAt(i, M.makeTranslation(0, 0, ((near ? .5 : 1.5) - i) * P)); m.frustumCulled = false; m.receiveShadow = shadow; m.renderOrder = order; slide.add(m); return m; };
  // road and pavements, cut every few metres so the shear stays smooth
  const roadT = texture(asphalt({ width: 2 * HALF, length: 10, gutter: .28, tracks: [[1.2, .45], [2.7, .45], [4.8, .45], [6.3, .45]], seed: 14, lines: [[HALF, .1, '#efeee6', 3, 2], [.42, .07, '#e2b33a'], [.56, .07, '#e2b33a'], [2 * HALF - .42, .07, '#e2b33a'], [2 * HALF - .56, .07, '#e2b33a']] }));
  add(plane(2 * HALF, P, 1, P / 10).rotateX(-Math.PI / 2), lam({ map: roadT }));
  const pave = lam({ map: texture(paving()) }); add(merge([-1, 1].map(f => plane(2.7, P, 1.35, P / 2).rotateX(-Math.PI / 2).translate(f * (HALF + .15 + 1.35), .14, 0))), pave);
  add(merge([-1, 1].map(f => box(.15, .22, P, '#b9b6ab', f * (HALF + .075), .04, 0))), lam({ vertexColors: true }));
  // workshops on the right
  const facT = texture(facades(), { repeat: false }), fac = lam({ map: facT, emissive: '#ffffff', ...(night ? { emissiveMap: texture(facadeLights(facT.image), { repeat: false }), emissiveIntensity: 1 } : { emissiveMap: facT, emissiveIntensity: .16 }) }), order = [0, 1, 3, 2, 0, 3], X = HALF + 2.85, walls = []; order.forEach((k, i) => { const h = 16 * [1, .82, .9, 1, .78, .94][i]; walls.push(plane(10, h, .25, h / 16, k * .25, 0).rotateY(-Math.PI / 2).translate(X, h / 2 + .14, -P / 2 + 5 + i * 10)); }); add(merge(walls), fac);
  const roof = []; order.forEach((k, i) => { const h = 16 * [1, .82, .9, 1, .78, .94][i], z = -P / 2 + 5 + i * 10; roof.push(box(12, .3, 10, '#8f8c84', X + 6, h + .2, z), box(12, 6, .1, ['#b5ab98', '#8fa394', '#a2a6ab', '#b9a294', '#b5ab98', '#a2a6ab'][i], X + 6, h - 2.8, z - 4.95)); });
  // hanging signs, drawn on one small sheet
  const T = [['大押', '#b3121f', '#ffe9a8'], ['汽車維修', '#0b4f93', '#ffffff'], ['冰室', '#f2ead6', '#b3121f'], ['五金', '#135a3b', '#f7e7a8']], hangT = texture(canvas(512, 512, (g, w) => T.forEach(([t, bg, fg], i) => { const x = i * 128; g.fillStyle = bg; g.fillRect(x, 0, 128, 512); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 8, 8, 112, 496); const n = [...t], s = Math.min(100, 440 / n.length); g.font = `900 ${s}px ${ZH}`; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; n.forEach((c, k) => g.fillText(c, x + 64, 256 + (k - (n.length - 1) / 2) * s * 1.1)); })), { repeat: false }), hang = [];
  for (const [i, z, y, h] of [[0, -21, 7.4, 3.4], [1, -8, 6.7, 3.8], [2, 9, 7.6, 3.0], [3, 22, 6.6, 3.2]]) { for (const f of [1, -1]) hang.push(plane(1.05, h, .25, 1, i * .25, 0).rotateY(f > 0 ? 0 : Math.PI).translate(X - 1.35, y, z + f * .1)); roof.push(box(1.07, h, .17, '#3a3c3f', X - 1.35, y, z), box(1.0, .06, .06, '#55585b', X - .5, y + h / 2 - .2, z), box(1.0, .06, .06, '#55585b', X - .5, y - h / 2 + .2, z)); }
  add(merge(hang), lam({ map: hangT, emissive: '#ffffff', emissiveMap: hangT, emissiveIntensity: night ? .95 : .18 }));
  // left: masonry wall with a coping, banyans above
  const WX = -(HALF + 2.85), wall = [plane(P, 5.4, P / 6, .9).rotateY(Math.PI / 2 - 0).translate(0, 0, 0)]; { const g = wall[0], Q = g.attributes.position; for (let i = 0; i < Q.count; i++) { const y = Q.getY(i) + 2.7; Q.setXYZ(i, WX - y * .10, y + .1, Q.getZ(i)); } g.computeVertexNormals(); } add(wall[0], lam({ map: texture(masonry()) }));
  roof.push(box(.7, .22, P, '#a8a598', WX - .72, 5.6, 0)); add(merge([plane(60, P).rotateX(-Math.PI / 2).translate(WX - 31, 5.5, 0)]), lam({ color: '#6f7f52' }));
  // railings, lamp posts, meters, bollards
  for (let z = -P / 2; z < P / 2; z += 2) if (z < -14 || z > 6) { roof.push(box(.05, 1.0, .05, '#8b9094', -(HALF + .32), .64, z)); roof.push(box(.04, .04, 2, '#a4a9ac', -(HALF + .32), 1.12, z + 1), box(.03, .03, 2, '#a4a9ac', -(HALF + .32), .75, z + 1), box(.03, .03, 2, '#a4a9ac', -(HALF + .32), .40, z + 1)); }
  for (const z of [-22, 8]) { roof.push(tint(new THREE.CylinderGeometry(.06, .10, 7.8, 8).translate(-(HALF + .5), 3.9, z), '#8f9598'), box(1.7, .08, .08, '#8f9598', -(HALF - .3), 7.75, z), box(.6, .10, .24, '#d9d8cc', -(HALF - 1.1), 7.70, z)); }
  for (const z of [-26, -12, 1, 14, 27]) roof.push(tint(new THREE.CylinderGeometry(.05, .05, .95, 8).translate(HALF + .35, .6, z), '#c7a51c'), box(.02, .1, .12, '#1b1c1e', HALF + .30, .95, z));
  add(merge(roof), lam({ vertexColors: true }));
  // parked light van and hatchback, right-hand kerb
  const car = (z, body, van) => { const x = HALF - 1.05, h = van ? 1.92 : 1.42, L = van ? 4.7 : 3.9, S = [], k = van ? [[-.5, .5], [-.5, .98], [-.40, 1.12], [-.24, 1.9], [.46, 1.92], [.5, 1.0], [.5, .4]] : [[-.5, .4], [-.49, .78], [-.26, .92], [-.10, 1.40], [.26, 1.42], [.46, .98], [.5, .5]]; const sh = new THREE.Shape(k.map(([a, b]) => new THREE.Vector2(a * L, b))); sh.lineTo(.5 * L, .28); sh.lineTo(-.5 * L, .28); const g = new THREE.ExtrudeGeometry(sh, { depth: 1.62, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 1 }).translate(0, 0, -.81).rotateY(-Math.PI / 2).translate(x, 0, z); S.push(tint(g.index ? g.toNonIndexed() : g, body, .15));
    const wy = van ? 1.42 : 1.13, wh = van ? .52 : .36; for (const f of [-1, 1]) S.push(box(.02, wh, L * (van ? .62 : .5), '#1d2225', x + f * .87, wy, z + L * .03, 0)); S.push(tint(new THREE.PlaneGeometry(1.4, wh + .12).rotateX(van ? -.22 : -.75).rotateY(Math.PI).translate(x, wy + .06, z - L * (van ? .345 : .20) - .02), '#1d2225'), tint(new THREE.PlaneGeometry(1.35, wh).translate(x, wy, z + L * (van ? .5 : .40) + .04), '#1d2225'), box(1.2, .12, .05, '#7d1016', x, .82, z + L * .5 + .05), box(.52, .13, .04, '#e9c71c', x, .62, z + L * .5 + .06));
    for (const a of [-.32, .31]) for (const f of [-1, 1]) S.push(tint(new THREE.CylinderGeometry(.31, .31, .2, 18).rotateZ(Math.PI / 2).translate(x + f * .75, .31, z + a * L), '#17181a'), tint(new THREE.CylinderGeometry(.18, .18, .21, 14).rotateZ(Math.PI / 2).translate(x + f * .75, .31, z + a * L), '#a9acaf')); return S; };
  add(merge([...car(-20, '#e9e8e2', true), ...car(18, '#8d3a34', false)].map(g => g.index ? g : g)), lam({ vertexColors: true, side: THREE.DoubleSide }));
  // scooters at the kerb, cones and a drum outside the workshop
  loadProps().then(k => { if (!k || !group.parent) return; add(merge([-6.4, -5.3, -4.1].map((z, i) => put(k.scooter, [HALF - .98, 0, z], [.12, .2, .06][i])).concat([[HALF + 1.0, 24.4], [HALF + 1.0, 26.2], [HALF + .55, -27.5]].map(([x, z]) => put(k.cone, [x, .14, z])), put(k.drum, [HALF + 2.3, .14, 25.4]))), lam({ vertexColors: true }), { near: 4 }); });
  // trees over the wall
  const leafM = (night ? lam : basic)({ map: texture(foliage(), { repeat: false, aniso: 4 }), alphaTest: .42, side: THREE.DoubleSide }), t = [[], [], [], []]; for (let c = 0; c < COPIES; c++) for (let i = 0; i < 15; i++) { const k = i % 3, h = 6 + r() * 5, z = (1.5 - c) * P - P / 2 + (i + r() * .6) * 4; t[k].push([WX - 2.2 - r() * 7, 5.1, z, r() * 3, h * 1.15, h, h * 1.15, ['#ffffff', '#dfe6d4', '#fff6e2'][r() * 3 | 0]]); t[3].push([WX - 1.2 - r(), 5.35, z + 1, r() * 3, 3.2, 1.3 + r(), 3.2]); }
  t.forEach((l, k) => slide.add(instances(treeCards(k, 3, night), leafM, l)));
  if (night) lightUp();
  // after dark: lamp posts, light spilling out of the open shops, neon in the damp air, studs down the middle
  function lightUp() {
    const each = f => Array.from({ length: COPIES }, (_, c) => f((1.5 - c) * P)).flat(), lay = (x0, x1, y, cx, cz, rx, rz, c) => { const g = plane(x1 - x0, 2 * rz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, cz), Q = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < Q.count; i++) U.setXY(i, .5 + (Q.getX(i) - cx) / rx / 2, .5 + (Q.getZ(i) - cz) / rz / 2); return tint(g, c); }, lit = [];
    for (const z of [-22, 8]) for (const [x0, x1, y] of [[-HALF, HALF, .014], [-(HALF + 2.85), -(HALF + .15), .155], [HALF + .15, HALF + 2.85, .155]]) lit.push(lay(x0, x1, y, -(HALF - 1.1), z, 9, 14, '#ffc58a'));
    order.forEach((k, i) => { if (k === 1) return; const z = -P / 2 + 5 + i * 10, c = k === 2 ? '#ffcf8e' : '#d6e6f2'; lit.push(lay(HALF + .15, HALF + 2.85, .16, X, z, 5, 5.4, c), lay(.4, HALF, .018, X - .6, z, 5.6, 6, c)); });
    const m = poolMat('#ffffff', .42); m.vertexColors = true; add(merge(lit), m, { order: 2 });
    slide.add(glows(each(o => [-22, 8].map(z => [-(HALF - 1.1), 7.62, z + o])), 3.4, .9), glows(each(o => [[-21, 7.4, '#ff3a4a'], [-8, 6.7, '#4aa3ff'], [9, 7.6, '#ffcf9a'], [22, 6.6, '#58e08c']].map(([z, y, c]) => [X - 1.35, y, z + o, c])), 8, .30));
  }
  let shine = null; if (night) { shine = studs(Array.from({ length: COPIES * 6 }, (_, i) => [0, .03, 1.5 * P + 30 - i * 10, '#ffffff'])); slide.add(shine); }
  const lampAt = (s, o = {}) => { let m = 1e9, z = 0; for (const a of [22, -8]) { const d = a + Math.round((s - a) / P) * P - s; if (Math.abs(d) < Math.abs(m)) { m = d; z = -(s + d); } } o.x = -(HALF - 1.1); o.y = -z * road.slope + 7.62; o.z = z; o.ds = m; return o; };
  // stand-in for a road: straight north, constant gradient, two lanes
  const road = { straight: true, slope, length: Infinity, locate(x, z, hint, o = {}) { o.i = 0; o.s = -z; o.d = x; o.x = 0; o.z = z; o.tx = 0; o.tz = -1; o.g = road.slope; o.b = 0; o.k = 0; o.y = -z * road.slope; o.yaw = 0; return o; }, at(s, d = 0, o = {}) { o.x = d; o.z = -s; o.y = s * road.slope; o.tx = 0; o.tz = -1; o.g = road.slope; o.b = 0; o.k = 0; o.yaw = 0; return o; } };
  slide.matrixAutoUpdate = false; const place = z => { const c = Math.round(z / P) * P; slide.matrix.set(1, 0, 0, 0, 0, 1, -road.slope, -c * road.slope, 0, 0, 1, c, 0, 0, 0, 1); slide.matrixWorldNeedsUpdate = true; }; place(0);
  const parked = { period: P, list: [{ s: 20, d: HALF - 1.05, len: 4.7, wid: 1.74 }, { s: -18, d: HALF - 1.05, len: 3.9, wid: 1.74 }, { s: 5.25, d: HALF - .98, len: 3.0, wid: 1.66 }] };
  return { road, group, parked, sky: night ? 'nightStreet' : 'street', lampAt, studs: shine, lim: [-2.95, 2.95], lane: -1.85, spawn: { s: 0, d: -1.85 }, slide, setSlope(v) { road.slope = v; place(0); }, update(o) { place(o.z); } };
}
