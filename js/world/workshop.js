// The garage: a tiled Hong Kong workshop with rows of tubes overhead, bright walls so a black car reads.
// Each wall only exists while the camera is on its inner side, so you can walk round the car freely.
import * as THREE from '../../vendor/three/three.module.min.js';
import { canvas, texture, tileNoise, rng, FONT, ZH } from './paint.js';
import { lam, basic, merge, tint } from './build.js';
import { loadProps, put } from './props.js';

const W = 9.6, L = 13.5, H = 4.3, CZ = 1.39;                              // room, centred on the car's wheelbase
const floorArt = () => canvas(1024, 1024, (g, w, h) => {
  const im = g.createImageData(w, h), d = im.data, a = tileNoise(w, h, 5, 5, 2), b = tileNoise(w, h, 40, 40, 6), r = rng(4);
  for (let i = 0, k = 0; i < w * h; i++, k += 4) { const v = (a[i] - .5) * 16 + (b[i] - .5) * 8 + (r() - .5) * 5; d[k] = 128 + v; d[k + 1] = 133 + v; d[k + 2] = 134 + v; d[k + 3] = 255; } g.putImageData(im, 0, 0);
  g.strokeStyle = 'rgba(40,44,46,.35)'; g.lineWidth = 3; for (const p of [.25, .5, .75]) { g.beginPath(); g.moveTo(0, h * p); g.lineTo(w, h * p); g.stroke(); }
  g.fillStyle = '#d9ab1e'; const X = v => (v / W + .5) * w, Y = v => (v / L + .5) * h; for (const s of [-1.55, 1.55]) g.fillRect(X(s) - 4, Y(-3.1), 8, Y(3.1) - Y(-3.1)); g.fillRect(X(-1.55), Y(3.1) - 4, X(1.55) - X(-1.55), 8);
  for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h, q = 8 + r() * 26, l = g.createRadialGradient(x, y, 1, x, y, q); l.addColorStop(0, 'rgba(24,24,22,.30)'); l.addColorStop(1, 'rgba(24,24,22,0)'); g.fillStyle = l; g.fillRect(x - q, y - q, q * 2, q * 2); }
});
// lower half small green tiles, upper half paint
const wallArt = (w, h, extra) => canvas(w, h, (g) => {
  const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#c9ceca'); l.addColorStop(.5, '#e4e7e2'); l.addColorStop(1, '#dfe3dd'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  const y0 = h * .64, s = 14, r = rng(9); for (let y = y0; y < h; y += s) for (let x = 0; x < w; x += s) { const v = r() * 12; g.fillStyle = `rgb(${110 + v},${150 + v},${136 + v})`; g.fillRect(x + .7, y + .7, s - 1.4, s - 1.4); } g.fillStyle = '#4c6f62'; g.fillRect(0, y0 - 6, w, 7); extra?.(g, w, h);
});
export function buildWorkshop(renderer) {
  const group = new THREE.Group(), room = new THREE.Group(); room.position.z = CZ; group.add(room); const walls = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texture(floorArt(), { repeat: false }), roughness: .34, metalness: 0, envMapIntensity: .9 })); room.add(floor);
  const face = (w, h, tex, pos, ry, out) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic({ map: texture(tex, { repeat: false }) })), g = new THREE.Group(); m.position.set(pos[0], h / 2, pos[2]); m.rotation.y = ry; g.add(m); g.userData.out = out; room.add(g); walls.push(g); return g; };
  const T = (g, s, x, y, px, c, f = ZH, wt = 900) => { g.font = `${wt} ${px}px ${f}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const sideL = face(L, H, wallArt(1350, 430, (g, w, h) => { g.fillStyle = '#5e6a66'; g.fillRect(120, 70, 420, 170); for (let i = 0; i < 26; i++) { const r = rng(i + 3); g.fillStyle = ['#b9bdbf', '#8a9094', '#c6a53a', '#a33'][i % 4]; g.save(); g.translate(145 + (i % 13) * 30, 100 + (i / 13 | 0) * 74); g.rotate((r() - .5) * .2); g.fillRect(-3, 0, 6 + r() * 5, 34 + r() * 22); g.beginPath(); g.arc(1, 0, 7 + r() * 4, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#f7f6ef'; g.fillRect(640, 60, 250, 150); T(g, '工多時少', 765, 104, 44, '#b3121f'); T(g, '先做先得', 765, 160, 44, '#b3121f'); }), [-W / 2, 0, 0], Math.PI / 2, [-1, 0]);
  const sideR = face(L, H, wallArt(1350, 430, (g) => { g.fillStyle = '#f6f5ee'; g.fillRect(300, 60, 210, 150); g.fillStyle = '#123f86'; g.fillRect(300, 60, 210, 34); T(g, '機油價目', 405, 78, 24, '#fff'); g.fillStyle = '#55595b'; for (let i = 0; i < 6; i++) { g.fillRect(318, 108 + i * 16, 90, 5); g.fillRect(450, 108 + i * 16, 40, 5); } g.fillStyle = '#c6ccc9'; g.beginPath(); g.arc(150, 116, 46, 0, 7); g.fill(); g.fillStyle = '#fbfbf7'; g.beginPath(); g.arc(150, 116, 40, 0, 7); g.fill(); g.strokeStyle = '#17181a'; g.lineWidth = 5; g.beginPath(); g.moveTo(150, 116); g.lineTo(150, 88); g.moveTo(150, 116); g.lineTo(172, 126); g.stroke(); }), [W / 2, 0, 0], -Math.PI / 2, [1, 0]);
  const back = face(W, H, wallArt(960, 430, (g, w) => { g.fillStyle = '#8f9593'; g.fillRect(620, 92, 210, 338); g.fillStyle = '#6d7371'; for (let y = 100; y < 428; y += 11) g.fillRect(626, y, 198, 3); g.fillStyle = '#174a3a'; g.fillRect(150, 150, 330, 84); T(g, 'CL7 工房', 315, 195, 54, '#f3f1e4', `${FONT}, ${ZH}`); }), [0, 0, L / 2], Math.PI, [0, 1]);
  // front: roller shutter most of the way up, daylight street beyond
  const front = face(W, H, canvas(960, 430, (g, w, h) => {
    g.fillStyle = '#d5d9d4'; g.fillRect(0, 0, w, h); const l = g.createLinearGradient(0, 110, 0, h); l.addColorStop(0, '#f3f8fb'); l.addColorStop(.55, '#dfe9ee'); l.addColorStop(1, '#b8bfc0'); g.fillStyle = l; g.fillRect(90, 96, w - 180, h - 96); g.fillStyle = 'rgba(120,136,140,.35)'; for (let i = 0; i < 9; i++) g.fillRect(110 + i * 84, 150 + (i * 37 % 60), 58, h); g.fillStyle = '#9ea39f'; g.fillRect(90, h - 40, w - 180, 40);
    for (let y = 60; y < 128; y += 10) { const q = g.createLinearGradient(0, y, 0, y + 10); q.addColorStop(0, '#c8ccc8'); q.addColorStop(1, '#8c918d'); g.fillStyle = q; g.fillRect(84, y, w - 168, 10); } g.fillStyle = '#5b605d'; g.fillRect(84, 128, w - 168, 8); }), [0, 0, -L / 2], 0, [0, -1]);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L).rotateX(Math.PI / 2), basic({ color: '#8d9492' })); ceil.position.y = H; const lid = new THREE.Group(); lid.add(ceil); lid.userData.up = true; room.add(lid); walls.push(lid);
  // tubes: three rows of four, plus uprights in the corners
  const tube = [], frame = []; for (const x of [-2.9, 0, 2.9]) for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 3.1; tube.push(new THREE.BoxGeometry(.055, .055, 2.35).translate(x - .07, H - .34, z), new THREE.BoxGeometry(.055, .055, 2.35).translate(x + .07, H - .34, z)); frame.push(tint(new THREE.BoxGeometry(.30, .06, 2.5).translate(x, H - .28, z), '#e6e8e4')); }
  const tubes = new THREE.Mesh(merge(tube), basic({ color: '#ffffff' })); lid.add(tubes); lid.add(new THREE.Mesh(merge(frame), lam({ vertexColors: true })));
  const shadow = contact(); shadow.position.set(0, .004, CZ); group.add(shadow);
  // what the paint reflects: the same room, with the lights at their real strength
  const dark = new THREE.Scene(), was = tubes.material.color.clone(); { const c = room.clone(true); c.position.z = 0; c.position.y = -.75; dark.add(c); c.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); if (m.geometry === tubes.geometry) m.material.color.setScalar(26); else if (m.material.isMeshStandardMaterial) m.material = basic({ map: m.material.map, color: '#8f9394' }); else if (m.material.isMeshBasicMaterial) m.material.color.multiplyScalar(m.material.map ? .62 : .5); } }); }
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(dark, .012, .1, 40).texture; pm.dispose(); dark.traverse(m => m.material?.dispose?.()); void was;
  const light = new THREE.Group(); light.add(new THREE.HemisphereLight('#f6faff', '#8b8f8c', .55)); const key = new THREE.DirectionalLight('#ffffff', .7); key.position.set(1.4, 6, -3); light.add(key); group.add(light);
  const ready = loadProps().then(k => { if (k) furnish(k, { left: sideL, right: sideR, back, floor: room }); });   // the tools come later than the room
  return { group, env, room, ready,
    update(cam) { const x = cam.position.x, z = cam.position.z - CZ; for (const w of walls) { if (w.userData.up) w.visible = cam.position.y < H - .1; else { const [a, b] = w.userData.out; w.visible = x * a + z * b < (a ? W / 2 : L / 2) - .05; } } },
  };
}
// a tyre lying on its side, 215/45R17
const TYRE = [[.214, -.086], [.232, -.106], [.286, -.108], [.309, -.090], [.312, 0], [.309, .090], [.286, .108], [.232, .106], [.214, .086]];
const tyre = (x, y, z, flat) => { const g = new THREE.LatheGeometry(TYRE.map(([r, h]) => new THREE.Vector2(r, h)), 26); if (!flat) g.rotateX(Math.PI / 2); return tint(g.translate(x, y, z), '#2a2c2f', .3); };
// Tools and machines round the walls. A wall that is hidden takes its furniture with it. Everything faces +x as stored.
function furnish(k, at) {
  const R = W / 2, H2 = Math.PI / 2, PI = Math.PI, solid = lam({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .012 }), soft = basic({ map: texture(blot(), { repeat: false }), color: '#000000', transparent: true, depthWrite: false, opacity: .62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const rack = (x, z) => { const l = [put(k.tyres, [x, 0, z], H2)]; for (const y of [.42, .995]) for (let i = 0; i < 5; i++) l.push(tyre(x, y, z - .46 + i * .23)); return l; };
  const lay = (wall, list, shade) => { const m = new THREE.Mesh(merge(list), solid); wall.add(m); const s = new THREE.Mesh(merge(shade.map(([x, z, w, l]) => new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(x, .006, z))), soft); s.renderOrder = 1; wall.add(s); };
  lay(at.right, [put(k.drum, [R - .40, 0, -5.9]), put(k.drum, [R - .42, 0, -5.15], 1.9), ...rack(R - .36, -4.0), put(k.chest, [R - .30, 0, -2.75], PI), put(k.bench, [R - .36, 0, -1.55], PI), put(k.bench, [R - .36, 0, -.28], PI), put(k.can, [R - .42, .90, -1.9], .6), put(k.can, [R - .75, 0, .72], 2.2), put(k.changer, [R - .85, 0, 2.6], PI), put(k.balancer, [R - .40, 0, 4.4], PI)],
    [[R - .40, -5.5, 1.0, 1.9], [R - .36, -4.0, .95, 1.75], [R - .30, -2.75, .75, 1.1], [R - .36, -.92, 1.0, 3.0], [R - .85, 2.6, 1.9, 1.9], [R - .40, 4.4, .9, 1.5]]);
  lay(at.left, [put(k.bench, [-R + .36, 0, 2.6]), put(k.bench, [-R + .36, 0, 3.87]), put(k.chest, [-R + .30, 0, 5.0]), ...rack(-R + .36, .9), put(k.ext, [-R + .16, .62, -2.7], 0), put(k.drum, [-R + .42, 0, -4.4]), ...[0, 1, 2, 3].map(i => tyre(-R + .46, .11 + i * .218, -5.4, true))],
    [[-R + .36, 3.2, 1.0, 3.0], [-R + .30, 5.0, .75, 1.1], [-R + .36, .9, .95, 1.75], [-R + .42, -4.4, .95, .95], [-R + .46, -5.4, .95, .95]]);
  lay(at.back, [put(k.scooter, [-2.6, 0, L / 2 - 1.05], .5), put(k.crane, [R - 1.6, 0, L / 2 - 1.6], .35)], [[-2.6, L / 2 - 1.05, 2.0, 1.1]]);
  lay(at.floor, [put(k.jack, [2.15, 0, -3.35], 2.5), put(k.stand, [2.75, 0, -2.45], .4), put(k.stand, [3.0, 0, -2.8], 1.2)], [[2.15, -3.35, 1.0, .75], [2.87, -2.62, .8, .8]]);
}
const blot = () => canvas(64, 64, (g, w) => { const im = g.createImageData(w, w), d = im.data; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = Math.abs(i / (w - 1) * 2 - 1), y = Math.abs(j / (w - 1) * 2 - 1), q = Math.max(0, 1 - Math.hypot(Math.max(0, x - .55), Math.max(0, y - .55)) / .45); d[(j * w + i) * 4 + 3] = 255 * q * q * (3 - 2 * q); } g.putImageData(im, 0, 0); });
// soft contact shadow, drawn once
export function contact(w = 2.7, l = 5.7) {
  const S = 128, D = canvas(S, S * 2, (g, a, b) => { const im = g.createImageData(a, b), d = im.data; const box = (x, y, hx, hy, r) => { const dx = Math.max(0, Math.abs(x) - hx), dy = Math.max(0, Math.abs(y) - hy); return Math.max(0, 1 - Math.hypot(dx, dy) / r); };
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const x = (i / (a - 1) - .5) * w, y = (j / (b - 1) - .5) * l, q = box(x, y, .62, 1.95, .50); let v = q * q * (3 - 2 * q) * .86; for (const sx of [-.76, .76]) for (const sy of [-1.335, 1.335]) { const t = box(x - sx, y - sy, .08, .10, .26); v = Math.max(v, t * t * .97); } d[(j * a + i) * 4 + 3] = v * 255; } g.putImageData(im, 0, 0); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), basic({ map: texture(D, { repeat: false }), transparent: true, depthWrite: false, color: '#000000', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.renderOrder = 2; return m;
}
