// The Euro R meter: three self-lit dials in red, warning lights, odometer, needles.
// Every position below was measured off photos of the real meter, on a drawing 1344 × 504 for a face 312 × 117 mm.
import * as THREE from '../../vendor/three/three.module.min.js';
import { canvasTex } from './materials.js';
import { rounded } from './kit.js';
import { ICON, HUE, LAMPS } from '../data/lamps.js';

export const CL = { w: .312, h: .117, px: 1344, py: 504 };
const EDGE = [90, 40];                                                      // the black face runs on this far, in drawing units, to fill the hood
export const TACH_MAX = 9500, SPEED_MAX = 180;
// centre, radius of the thin outer line, angle of zero (clockwise from three o'clock), degrees per unit
const SP = { c: [672, 277], r: 268, a0: 159.5, per: 221 / 180 }, TA = { c: [236, 304], r: 171, a0: 135.5, per: 19.37 / 1000 }, PD = { c: [1105, 304], r: 172 };
// the two small needles turn about their own pins, off the centre of the pod
const FU = { p: [1088, 243], a: [203.7, 293.9], s: [222.5, 279.4] }, TE = { p: [1174, 317], a: [61.2, -33.1], s: [401.4, 345.2] };
const LCD = { c: [690, 404], w: 290, h: 36 }, RAD = Math.PI / 180, RED = '#ff4338', HOT = '#ff2018', SANS = 'Helvetica, Arial, "Liberation Sans", sans-serif';
const paths = {}, path = d => paths[d] ||= new Path2D(d);

// one symbol, `s` pixels across, centred on x, y
export function drawIcon(g, id, x, y, s, colour, glow = 0) {
  const i = ICON[id]; g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.lineWidth = 1.7; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = colour; if (glow) { g.shadowColor = colour; g.shadowBlur = glow; }
  if (i.s) g.stroke(path(i.s)); if (i.f) g.fill(path(i.f)); if (i.t) { g.font = `700 5.6px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i.t, 12, 12.3); } g.restore();
}

// the printed face
export function faceArt(g, W = CL.px, [ex, ey] = [0, 0]) {
  const zoom = W / (CL.px + 2 * ex); g.save(); g.scale(zoom, zoom); g.translate(ex, ey); g.fillStyle = '#060303'; g.fillRect(-ex, -ey, CL.px + 2 * ex, CL.py + 2 * ey);
  const at = ([x, y], r, a) => [x + Math.cos(a * RAD) * r, y + Math.sin(a * RAD) * r], glow = b => { g.shadowColor = HOT; g.shadowBlur = b * zoom; };
  const arc = ([x, y], r, a, b, w, col = RED) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a * RAD, b * RAD); g.stroke(); }, tick = (c, r0, r1, a, w, col = RED) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...at(c, r0, a)); g.lineTo(...at(c, r1, a)); g.stroke(); };
  const text = (s, x, y, px, col = RED, wt = 700, sx = 1, style = '') => { g.save(); g.translate(x, y); g.scale(sx, 1); g.font = `${style} ${wt} ${px}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); };
  // light from the rings drifts over the black face
  for (const { c: [x, y], r } of [SP, TA, PD]) { const l = g.createRadialGradient(x, y, r * .62, x, y, r + 70); l.addColorStop(0, 'rgba(120,8,6,0)'); l.addColorStop(.62, 'rgba(150,14,10,.24)'); l.addColorStop(1, 'rgba(110,6,4,0)'); g.fillStyle = l; g.fillRect(-ex, -ey, CL.px + 2 * ex, CL.py + 2 * ey); }
  // outline, fine ticks, a band broken at every main tick
  // o: how far inside the outline the fine ticks, the band and the main ticks sit
  const scale = (c, r, a0, a1, main, fine, o) => {
    for (let i = 0; i <= fine; i++) tick(c, r - o.f[0], r - o.f[1], a0 + (a1 - a0) * i / fine, 1.9, 'rgba(255,72,60,.78)');
    glow(7); const gap = 2.6 / r / RAD; for (let i = 0; i + 1 < main.length; i++) arc(c, r - o.b[0], main[i] + gap, main[i + 1] - gap, o.b[1]); for (const a of main) tick(c, r - o.m, r - o.f[1] + 1, a, o.w); g.shadowBlur = 0;
  };
  { const { c, r, a0, per } = SP, m = []; for (let v = 0; v <= 180; v += 10) m.push(a0 + v * per); arc(c, r, a0 - .4, a0 + 180 * per + .4, 2.4); scale(c, r, a0, a0 + 180 * per, m, 90, { f: [19, 8.5], b: [32, 10], m: 38, w: 4.6 }); glow(12); for (let v = 0; v <= 180; v += 20) { const s = String(v), [x, y] = at(c, s.length > 2 ? 186 : 196, a0 + v * per + (v === 0 ? 2.4 : v === 180 ? -3 : 0)); text(s, x, y, 41); } text('km/h', 672, 120, 23, RED, 700, 1, 'italic'); g.shadowBlur = 0; }
  { const { c, r, a0, per } = TA, end = a0 + 9550 * per, m = []; for (let v = 0; v <= 9; v++) m.push(a0 + v * 1000 * per); arc(c, r, a0 - .6, end + .6, 2.4); scale(c, r, a0, end, m, 96, { f: [19, 9.5], b: [27, 6], m: 32, w: 4 }); glow(8); arc(c, r - 20, a0 + 8400 * per, end, 21, '#ff2a24'); g.shadowBlur = 0; for (const v of [8950, 9300]) tick(c, r - 33, r - 7, a0 + v * per, 3, '#060303'); glow(12); for (let v = 0; v <= 9; v++) text(String(v), ...at(c, 121, a0 + v * 1000 * per), 35); text('×1000r/min', 236, 214, 18, RED, 700, .96); g.shadowBlur = 0; }
  { const { c, r } = PD; arc(c, r, 218.5, 405.3, 2.4); for (const [a, b] of [FU.s, [TE.s[1], TE.s[0]]]) scale(c, r, a, b, a > 300 ? [a, b] : [a, (a + b) / 2, b], 32, { f: [16, 6.5], b: [23, 6.5], m: 28, w: 5 });
    glow(12); for (const [s, a] of [['E', 226.4], ['F', 277.5], ['H', 349], ['C', 399.5]]) text(s, ...at(c, 129, a), 29); g.shadowBlur = 0; drawIcon(g, 'fuel', ...at(c, 125, 252), 31, RED, 6); drawIcon(g, 'temp', ...at(c, 125, 374), 31, RED, 6); }
  // the Euro R mark
  { g.save(); g.translate(620, 146); g.strokeStyle = RED; g.lineWidth = 4; g.lineJoin = 'round'; glow(9); const p = (...q) => { g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    p([15, 8], [2, 8], [2, 15], [15, 15]); p([2, 11.5], [14, 11.5]); p([20, 6.5], [20, 15], [33, 15], [33, 6.5]); p([39, 16.5], [39, 8], [50, 8]); p([55, 8], [69, 8], [69, 15], [55, 15], [55, 8]); g.lineWidth = 4.6; p([77, 17], [77, -3], [97, -3], [102, 0], [102, 5], [97, 8], [84, 8]); p([89, 8], [98, 14.5], [114, 14.5]); g.restore(); }
  // lights that are off can just be made out
  for (const l of LAMPS) drawIcon(g, l.id, ...l.at, l.size || 42, '#241416'); g.restore();
}

// seven-segment figures for the odometer
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
export function lcdArt(g, W, H, odo, trip) {
  const k = H / LCD.h; g.save(); g.clearRect(0, 0, W, H); g.fillStyle = '#0d0505'; g.fillRect(0, 0, W, H); g.scale(k, k); g.lineCap = 'butt';
  const fig = (ch, x) => { if (ch === '.') { g.fillStyle = RED; g.fillRect(x - 3.4, 26.5, 3.6, 3.6); return x + 3; } const w = 13, y = 7, h = 23, on = SEG[ch] || ''; for (const [s, a, b, c, d] of [['a', 1, 0, w - 1, 0], ['b', w, 1, w, h / 2 - 1], ['c', w, h / 2 + 1, w, h - 1], ['d', 1, h, w - 1, h], ['e', 0, h / 2 + 1, 0, h - 1], ['f', 0, 1, 0, h / 2 - 1], ['g', 1, h / 2, w - 1, h / 2]]) { g.strokeStyle = on.includes(s) ? RED : 'rgba(255,60,50,.07)'; g.lineWidth = 3.1; g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); g.stroke(); } return x + 20; };
  let x = 22; for (const ch of String(odo).padStart(6, '0').slice(-6)) x = fig(ch, x); g.fillStyle = RED; g.font = `700 12px ${SANS}`; g.textAlign = 'center'; g.fillText('TRIP', 171, 16); g.fillText('A', 171, 29); const t = trip.padStart(5, ' '); x = 194; for (const ch of t) x = fig(ch, x); g.restore();
}

// the same meter laid flat for the screen: everything that moves or lights up, drawn over faceArt
export function liveArt(g, W, { rpm = 0, kmh = 0, odo = 0, trip = 0, dial, lit }) {
  const z = W / CL.px, w = dial.sweep, mix = ([a, b], t) => a + (b - a) * Math.max(0, Math.min(1.03, t)); g.save(); g.clearRect(0, 0, W, CL.py * z); g.scale(z, z); g.fillStyle = `rgba(6,3,3,${Math.max(0, 1 - dial.glow).toFixed(3)})`; g.fillRect(0, 0, CL.px, CL.py);
  const pic = liveArt.lcd ||= Object.assign(document.createElement('canvas'), { width: 580, height: 72 }); lcdArt(pic.getContext('2d'), 580, 72, Math.floor(odo), (Math.floor(trip * 10) / 10 % 1000).toFixed(1)); g.globalAlpha = dial.glow > .6 ? 1 : .2; g.drawImage(pic, LCD.c[0] - LCD.w / 2, LCD.c[1] - LCD.h / 2, LCD.w, LCD.h); g.globalAlpha = 1;
  for (const l of LAMPS) if (lit[l.id]) drawIcon(g, l.id, ...l.at, l.size || 42, HUE[l.hue], 16 * z);
  g.lineCap = 'round'; for (const [[x, y], len, a] of [[TA.c, 156, TA.a0 + Math.min(TACH_MAX, Math.max(rpm, w * 9000)) * TA.per], [SP.c, 250, SP.a0 + Math.min(SPEED_MAX + 4, Math.max(Math.abs(kmh), w * 180)) * SP.per], [FU.p, 102, mix(FU.a, Math.max(dial.fuel, w))], [TE.p, 102, mix(TE.a, Math.max(dial.temp, w) - .05)]]) { g.save(); g.globalAlpha = Math.min(1, dial.glow + .1); g.translate(x, y); g.rotate(a * RAD); g.beginPath(); g.moveTo(2, 0); g.lineTo(len, 0); g.shadowColor = HOT; g.shadowBlur = 14 * z; g.strokeStyle = '#ff5a4c'; g.lineWidth = 9; g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#ffc7bb'; g.lineWidth = 2.4; g.stroke(); g.restore(); }
  g.restore();
}

export function buildCluster() {
  const grp = new THREE.Group(), clampTex = t => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }, k = CL.w / CL.px, W = CL.px + 2 * EDGE[0], H = CL.py + 2 * EDGE[1], tex = clampTex(canvasTex(W, H, g => faceArt(g, W, EDGE))), at = ([x, y]) => [(x / CL.px - .5) * CL.w, (.5 - y / CL.py) * CL.h];
  const basic = o => new THREE.MeshBasicMaterial({ toneMapped: false, ...o }), light = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const w = W * k / 2, h = H * k / 2, sheetShape = new THREE.Shape(rounded([[-w, -h], [w, -h], [w * .985, h * .45], [w * .62, h], [-w * .62, h], [-w * .985, h * .45]], [.022, .022, .05, .09, .09, .05]).map(p => new THREE.Vector2(...p))), fg = new THREE.ShapeGeometry(sheetShape); { const P = fg.attributes.position, U = fg.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / w / 2 + .5, P.getY(i) / h / 2 + .5); }
  const face = new THREE.Mesh(fg, basic({ map: tex })); grp.add(face);
  // odometer
  const lcdT = clampTex(canvasTex(580, 72, () => {})), lcd = new THREE.Mesh(new THREE.PlaneGeometry(LCD.w * k, LCD.h * k), basic({ map: lcdT })); lcd.position.set(...at(LCD.c), .0006); grp.add(lcd);
  // needles: a glowing bar with no cap, as on the real meter
  const nt = clampTex(canvasTex(256, 32, (g, w, h) => { g.shadowColor = HOT; g.shadowBlur = 9; g.fillStyle = '#ff5a4c'; g.beginPath(); g.moveTo(8, h / 2 - 5.5); g.quadraticCurveTo(3, h / 2, 8, h / 2 + 5.5); g.lineTo(w - 6, h / 2 + 3); g.lineTo(w - 6, h / 2 - 3); g.fill(); g.fill(); g.shadowBlur = 0; g.fillStyle = '#ffc7bb'; g.fillRect(12, h / 2 - 1.3, w - 22, 2.6); })), red = basic({ map: nt, ...light });
  const needle = (p, len) => { const n = new THREE.Mesh(new THREE.PlaneGeometry(len * k, 24 * k).translate(len * k / 2 - .0008, 0, 0), red); n.position.set(...at(p), .0026); n.renderOrder = 3; grp.add(n); return n; };
  const tach = needle(TA.c, 160), speed = needle(SP.c, 256), fuel = needle(FU.p, 106), temp = needle(TE.p, 106);
  // warning lights: one mesh, one picture of all the shapes, brightness by corner colour (black adds nothing)
  const N = LAMPS.length, C = 5, Rr = 4, cell = 96, sheet = clampTex(canvasTex(C * cell, Rr * cell, g => LAMPS.forEach((l, i) => { const x = (i % C + .5) * cell, y = (Math.floor(i / C) + .5) * cell; drawIcon(g, l.id, x, y, 66, '#fff', 14); drawIcon(g, l.id, x, y, 66, '#fff'); })));
  const pos = [], uv = [], idx = []; LAMPS.forEach((l, i) => { const [x, y] = at(l.at), s = (l.size || 42) * k * cell / 66 / 2, u = i % C, v = Math.floor(i / C); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + a * s, y + b * s, .0014); uv.push((u + (a + 1) / 2) / C, 1 - (v + (1 - b) / 2) / Rr); } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const lg = new THREE.BufferGeometry(), col = new THREE.BufferAttribute(new Float32Array(N * 12), 3); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lg.setAttribute('color', col); lg.setIndex(idx); const lamps = new THREE.Mesh(lg, basic({ map: sheet, vertexColors: true, ...light })); lamps.renderOrder = 2; grp.add(lamps); const hue = LAMPS.map(l => new THREE.Color(HUE[l.hue]));
  let shown = '', wrote = ''; const turn = (n, deg) => { n.rotation.z = -deg * RAD; }, mix = ([a, b], t) => a + (b - a) * Math.max(0, Math.min(1.03, t));
  return { group: grp,
    // dial: glow, sweep, fuel, temp from the electrics; lit: which warning lights are on; odo and trip in km
    set({ rpm = 0, kmh = 0, odo = 0, trip = 0, dial, lit }) {
      const w = dial.sweep, L = dial.glow; turn(tach, TA.a0 + Math.min(TACH_MAX, Math.max(rpm, w * 9000)) * TA.per); turn(speed, SP.a0 + Math.min(SPEED_MAX + 4, Math.max(Math.abs(kmh), w * 180)) * SP.per); turn(fuel, mix(FU.a, Math.max(dial.fuel, w))); turn(temp, mix(TE.a, Math.max(dial.temp, w) - .05));
      face.material.color.setScalar(L); red.color.setScalar(L); lcd.material.color.setScalar(L > .6 ? L : .16);
      const key = LAMPS.map(l => (lit[l.id] ? 1 : 0)).join(''); if (key !== shown) { shown = key; LAMPS.forEach((l, i) => { const c = hue[i], v = key[i] === '1' ? 1 : 0; for (let q = 0; q < 4; q++) col.setXYZ(i * 4 + q, c.r * v, c.g * v, c.b * v); }); col.needsUpdate = true; }
      const a = Math.floor(odo), t = (Math.floor(trip * 10) / 10 % 1000).toFixed(1); if (`${a}|${t}` !== wrote) { wrote = `${a}|${t}`; lcdArt(lcdT.image.getContext('2d'), 580, 72, a, t); lcdT.needsUpdate = true; }
    },
    dispose() { for (const t of [tex, lcdT, nt, sheet]) t.dispose(); } };
}
