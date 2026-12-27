// Road signs. Patterns after the Transport Department's: green on expressways, blue elsewhere, English over Chinese,
// yellow shields for route numbers, black panels for exit numbers. Drawn here, one picture for each board.
import * as THREE from '../../vendor/three/three.module.min.js';
import { canvas, texture, signs, signCard, ZH } from './paint.js';
import { basic, lam, merge, tint } from './build.js';

const GREEN = '#00784d', BLUE = '#0a5da8', WHITE = '#f7f7f2', BLACK = '#111213', YELLOW = '#fdc40f', RED = '#d5102b', EN = '"Helvetica Neue", Arial, sans-serif', PX = 112;
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }, split = (t, zh) => t.split(zh ? /、(?![^（]*）)/ : /, (?![^(]*\))/);
// text no wider than `max`; x is the left edge, the middle or the right edge by `how`
function text(g, t, x, y, size, max, { zh = false, how = 'left', color = WHITE, bold = 600 } = {}) { let s = size; g.textBaseline = 'middle'; g.textAlign = how; do { g.font = `${bold} ${s}px ${zh ? ZH : EN}`; s -= 1; } while (g.measureText(t).width > max && s > 8); g.fillStyle = color; g.fillText(t, x, y); return g.measureText(t).width; }
const panel = (g, w, h, bg) => { const q = Math.min(w, h) * .045; g.fillStyle = WHITE; round(g, 0, 0, w, h, q * 2.6); g.fill(); g.fillStyle = bg; round(g, q, q, w - 2 * q, h - 2 * q, q * 2); g.fill(); };
function shield(g, n, x, y, s) { g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.beginPath(); g.moveTo(-44, -50); g.lineTo(44, -50); g.lineTo(44, 8); g.bezierCurveTo(44, 34, 20, 44, 0, 52); g.bezierCurveTo(-20, 44, -44, 34, -44, 8); g.closePath(); g.fillStyle = YELLOW; g.fill(); g.strokeStyle = BLACK; g.lineWidth = 3; g.stroke(); g.restore(); text(g, String(n), x, y - s * .03, s * (String(n).length > 1 ? .62 : .82), s, { how: 'center', color: BLACK, bold: 700 }); }
function exitTag(g, n, x, y, h) { const w = h * (1.45 + String(n).length * .48); g.fillStyle = WHITE; round(g, x, y, w, h, h * .12); g.fill(); g.fillStyle = BLACK; round(g, x + h * .05, y + h * .05, w - h * .1, h * .9, h * .1); g.fill(); text(g, '出口', x + h * .16, y + h * .31, h * .36, h, { zh: true, bold: 700 }); text(g, 'Exit', x + h * .2, y + h * .72, h * .34, h); text(g, String(n), x + h * 1.08, y + h * .53, h * .82, w, { bold: 700 }); return w; }
// the road as it lies ahead, with the branch to the left
function fork(g, x, y0, y1, yb, len, t) { g.fillStyle = WHITE; g.beginPath(); g.moveTo(x - t / 2, y0); g.lineTo(x - t / 2, y1 + t * .5); g.lineTo(x, y1); g.lineTo(x + t / 2, y1 + t * .5); g.lineTo(x + t / 2, y0); g.fill(); g.save(); g.translate(x, yb); g.rotate(-Math.PI * .83); const q = t * .72; g.beginPath(); g.moveTo(0, -q / 2); g.lineTo(len - q * .5, -q / 2); g.lineTo(len, 0); g.lineTo(len - q * .5, q / 2); g.lineTo(0, q / 2); g.fill(); g.restore(); }
const pairs = (zh, en, n) => { const a = split(zh, true), b = split(en); return a.slice(0, n).map((z, i) => [z, b[i] ?? '']); };

function exitBoard(e, ahead, bg, half) {                                   // half a kilometre before, then where the slip lane starts
  const w = 4.7, h = half ? 3.9 : 4.7, W = w * PX, H = h * PX, names = pairs(e[2], e[3], 2);
  return { w, h, draw: g => { panel(g, W, H, bg); const x = W * .86; fork(g, x, H * .94, H * .09, H * (half ? .70 : .80), W * .30, W * .085); let y = H * (half ? .15 : .42); if (!half) { const [z, n] = pairs(ahead[1], ahead[2], 1)[0]; text(g, n, x - W * .09, H * .13, W * .098, W * .62, { how: 'right' }); text(g, z, x - W * .09, H * .245, W * .115, W * .62, { zh: true, how: 'right' }); shield(g, 9, W * .155, H * .18, W * .15); g.fillStyle = 'rgba(247,247,242,.0)'; }
    const max = W * (half ? .70 : .56), s = names.length > 1 ? .080 : .105; for (const [z, n] of names) { text(g, n, W * .06, y, W * s, max); text(g, z, W * .06, y + W * s * 1.12, W * s * 1.16, max, { zh: true }); y += W * s * 2.5; }
    if (e[4]) shield(g, e[4], W * .66, H * (half ? .20 : .45), W * .13); exitTag(g, e[1], W * .06, H - W * .19, W * .125); if (half) text(g, '½ km', W * .73, H - W * .125, W * .105, W * .3, { how: 'right' }); } };
}
function goreBoard(e, bg) {
  const w = 3.3, h = 1.75, W = w * PX, H = h * PX, [z, n] = pairs(e[2], e[3], 1)[0];
  return { w, h, draw: g => { const p = (k, c) => { g.beginPath(); g.moveTo(W * .17 + k * .4, k); g.lineTo(W - k * 2.2, k); g.quadraticCurveTo(W - k, k, W - k, k * 2.2); g.lineTo(W - k, H - k * 2.2); g.quadraticCurveTo(W - k, H - k, W - k * 2.2, H - k); g.lineTo(W * .17 + k * .4, H - k); g.lineTo(k * 1.4, H / 2); g.closePath(); g.fillStyle = c; g.fill(); }; p(0, WHITE); p(H * .045, bg); g.fillStyle = WHITE; g.beginPath(); g.moveTo(W * .20, H * .14); g.lineTo(W * .31, H * .14); g.lineTo(W * .155, H * .5); g.lineTo(W * .31, H * .86); g.lineTo(W * .20, H * .86); g.lineTo(W * .05, H * .5); g.fill(); text(g, n, W * .335, H * .20, H * .19, W * .62); text(g, z, W * .335, H * .43, H * .23, W * .62, { zh: true }); exitTag(g, e[1], W * .335, H * .60, H * .30); } };
}
function aheadBoard(a, bg) { const w = 3.9, h = 2.5, W = w * PX, H = h * PX, N = pairs(a[1], a[2], 2); return { w, h, draw: g => { panel(g, W, H, bg); shield(g, 9, W * .84, H * .27, W * .19); let y = H * (N.length > 1 ? .17 : .32); const s = N.length > 1 ? .095 : .125; for (const [z, n] of N) { text(g, n, W * .07, y, W * s, W * .62); text(g, z, W * .07, y + W * s * 1.15, W * s * 1.2, W * .62, { zh: true }); y += W * s * 2.55; } } }; }
function namePanel(z, n, bg, w = 3.4, h = 1.25) { const W = w * PX, H = h * PX; return { w, h, draw: g => { panel(g, W, H, bg); text(g, z, W / 2, H * .34, H * .36, W * .86, { zh: true, how: 'center', bold: 700 }); text(g, n, W / 2, H * .72, H * .26, W * .86, { how: 'center' }); } }; }
// a bridge over two lanes of road: where an expressway begins, and where it ends
function motorwaySign(on) { const w = 1.5, h = 1.5, W = w * PX, H = h * PX, c = on ? RED : WHITE; return { w, h, draw: g => { g.fillStyle = on ? RED : WHITE; round(g, 0, 0, W, H, W * .07); g.fill(); g.fillStyle = on ? WHITE : BLUE; round(g, W * .035, H * .035, W * .93, H * .93, W * .05); g.fill(); g.fillStyle = c; const q = p => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](W * x, H * y)); g.fill(); }; q([[.11, .36], [.89, .36], [.89, .425], [.80, .425], [.80, .52], [.73, .52], [.70, .425], [.30, .425], [.27, .52], [.20, .52], [.20, .425], [.11, .425]]); q([[.41, .13], [.48, .13], [.48, .30], [.385, .30]]); q([[.52, .13], [.59, .13], [.615, .30], [.52, .30]]); q([[.36, .47], [.48, .47], [.48, .89], [.29, .89]]); q([[.52, .47], [.64, .47], [.71, .89], [.52, .89]]); if (!on) { g.strokeStyle = RED; g.lineWidth = W * .08; g.lineCap = 'round'; g.beginPath(); g.moveTo(W * .08, H * .92); g.lineTo(W * .92, H * .08); g.stroke(); } } }; }
function stopSign() { const w = .56, h = .86, W = w * 240, H = h * 240; return { w, h, px: 240, draw: g => { g.fillStyle = WHITE; round(g, 0, 0, W, H, 10); g.fill(); g.fillStyle = RED; round(g, 5, 5, W - 10, H * .40, 8); g.fill(); text(g, '巴士站', W / 2, H * .15, H * .16, W * .86, { zh: true, how: 'center', bold: 700 }); text(g, 'Bus Stop', W / 2, H * .31, H * .12, W * .86, { how: 'center' }); text(g, '51', W / 2, H * .60, H * .30, W, { how: 'center', color: BLACK, bold: 700 }); text(g, '荃灣－上村', W / 2, H * .85, H * .11, W * .9, { zh: true, how: 'center', color: BLACK }); } }; }
const limitArt = n => canvas(160, 160, g => { g.fillStyle = RED; g.beginPath(); g.arc(80, 80, 79, 0, 7); g.fill(); g.fillStyle = WHITE; g.beginPath(); g.arc(80, 80, 59, 0, 7); g.fill(); text(g, String(n), 80, 84, n > 99 ? 64 : 84, 110, { how: 'center', color: BLACK, bold: 700 }); });

export class Boards {
  constructor(map, night) {
    this.map = map; this.night = night; this.list = []; this.rounds = new Map(); const L = map.road.length, W = map.road.wrap.bind(map.road);
    if (map.lanes) {
      const fast = s => map.limAt(s) >= 80, bg = s => fast(s) ? GREEN : BLUE, ahead = s => { let a = map.ahead[map.ahead.length - 1]; for (const q of map.ahead) if (q[0] <= s) a = q; return a; };
      for (const e of map.exits) { const s = e[0]; this.add(W(s - 640), exitBoard(e, null, bg(s), true)); this.add(W(s - 150), exitBoard(e, ahead(W(s + 300)), bg(s), false)); const q = this.nose(s); if (q !== null) this.list.push({ s: q, gore: true, ...goreBoard(e, bg(s)) }); }
      for (let s = 900; s < L; s += 3300) { let q = s; while (this.list.some(b => Math.abs(map.road.gap(b.s, q)) < 230)) q += 60; this.add(W(q), aheadBoard(ahead(W(q)), bg(q))); }
      // speed limits where they change, and a reminder now and then; the start and the end of each expressway
      let was = map.limAt(L - 20), last = -9e3; for (let s = 0; s < L; s += 20) { const v = map.limAt(s); if (v !== was || s - last > 2400) { this.list.push({ s: W(s + 6), limit: v }); last = s; if ((v >= 80) !== (was >= 80)) this.add(W(s + 45), motorwaySign(v >= 80), 1.2); } was = v; }
      this.list.push({ s: 62160, name: true, ...namePanel('城門隧道', 'Shing Mun Tunnels', BLUE, 4.2, 1.6) });
    } else {
      for (const [s, z, n] of map.places) this.add(s - 30 > 8 ? s - 30 : s + 20, namePanel(z, n, BLUE, 2.1, .84), 1.5); for (const s of map.stops) this.list.push({ s, stop: true, ...stopSign() }); this.list.push({ s: 22, limit: 50 }); this.list.push({ s: L / 2, limit: 50 });
    }
    this.list = this.list.filter(b => b.s >= 0 && b.s < L && !(map.tunnel(b.s) || map.tunnel(b.s + 30) || map.tunnel(b.s - 20))); this.list.sort((a, b) => a.s - b.s);
  }
  add(s, b, y = 2.3) { this.list.push({ s, y, ...b }); }
  // where the slip road has drawn clear of the main road
  nose(s) { const m = this.map, R = m.road; let best = null, near = 90; for (const r of m.ramps) { if (r.P[0][1] > 0) continue; const g = Math.abs(R.gap(s, r.P[0][0])); if (g > near) continue; for (let i = 0; i < r.P.length - 1; i++) { const [a, d0] = r.P[i], [b, d1] = r.P[i + 1], n = Math.max(1, Math.ceil(Math.abs(b - a) / 4)); let hit = null; for (let k = 0; k < n; k++) { const x = a + (b - a) * k / n, d = d0 + (d1 - d0) * k / n; if (-d - r.w - (m.lanesAt(x) * 3.65 + 2.7) > 3.4) { hit = x; break; } } if (hit !== null) { near = g; best = R.wrap(hit); break; } } } return best; }
  // keep the view of a board open: nothing tall on the verge in front of it
  hides(s, d) { if (d > 0) return false; for (const b of this.list) { const g = this.map.road.gap(s, b.s); if (g > -6 && g < (b.limit || b.stop ? 28 : 95) && -d < this.map.edge(s, false) + 12) return true; } return false; }
  texture(b) { const px = b.px || PX, t = texture(canvas(Math.round(b.w * px), Math.round(b.h * px), b.draw), { repeat: false, aniso: 8 }); return t; }
  card(k, w, h, map, own, x, y, z, yaw) { const g = new THREE.PlaneGeometry(w, h).rotateY(yaw).translate(x, y, z), m = new THREE.Mesh(g, basic({ map, alphaTest: .5, color: new THREE.Color().setScalar(this.night ? .62 : .98) })); m.userData.own = own; m.matrixAutoUpdate = false; k.g.add(m); }
  build(k, C) {
    const m = this.map, o = {}, Q = k.S('solid'), pole = C.S.pole, steel = [.62, .64, .65], two = !!m.lanes;
    for (const b of this.list) {
      if (b.s < k.s0 || b.s >= k.s1) continue; const e = two ? C.e(b.s) + C.sh(b.s) : 3.95, post = (d, top, q = 1) => { C.at(k, b.s + .16, d, o); const g = m.bridge(b.s) ? -1.2 : Math.min(0, m.ground(b.s, d)) - .4, y = o.y - o.b * d + g; Q.stamp(pole, o.x, y, o.z, 0, q, top - g, q, steel); k.keep.push([o.x, o.z, .6]); };
      if (b.limit) { let t = this.rounds.get(b.limit); if (!t) this.rounds.set(b.limit, t = texture(limitArt(b.limit), { repeat: false })); for (const d of [-(e + .75), ...(two && m.gap(b.s) > 1.7 && m.gap(b.s) < 9 && !m.bridge(b.s) ? [m.gap(b.s) / 2] : [])]) { const r = two ? .52 : .32; post(d, 2.35 + r); C.at(k, b.s, d, o); const y = o.y - o.b * d + 2.35, z = .05, x = o.x - o.tx * z, w = o.z - o.tz * z; this.card(k, r * 2, r * 2, t, false, x, y, w, o.yaw); } continue; }
      const t = this.texture(b), box = C.S.beam, put = (d, y, turn = 0) => { C.at(k, b.s, d, o); const y0 = o.y - o.b * d + y + b.h / 2; Q.stamp(box, o.x, y0, o.z, o.yaw + turn, b.w - .06, b.h - .06, .05, [.55, .57, .58]); this.card(k, b.w, b.h, t, true, o.x - o.tx * .05, y0, o.z - o.tz * .05, o.yaw + turn); };
      if (b.gore) { const d = -(e + 1.8); if (m.ground(b.s, d) > 2.5) continue; put(d, 1.3); for (const f of [-.8, .8]) post(d + f, 1.4, 2); continue; }
      if (b.stop) { const d = -4.75; post(d, 2.9, 1.2); put(d, 2.0, 0); continue; }
      const d = -(e + (two ? .9 : .8) + b.w / 2), high = Math.max(m.ground(b.s, d), m.ground(b.s, d - b.w * .4)) > (two ? 1.6 : 1.1) || two && m.at(m.wallL, b.s) === 1;
      // on the verge, or on an arm over the nearside lane where the slope leaves no room
      if (!high) { put(d, b.y || 2.3); for (const f of b.w > 1.8 ? [-.31, .31] : [0]) post(d + f * b.w, (b.y || 2.3) + b.h * .9, b.w > 3 ? 2.6 : 1.3); } else if (two) { const q = -(e + .35); put(q + .5 + b.w / 2, 5.6); post(q, 5.6 + b.h * .7, 3.6); const mid = q + (b.w + .6) / 2; C.at(k, b.s, mid, o); Q.stamp(box, o.x + o.tx * .16, o.y - o.b * mid + 5.6 + b.h * .5, o.z + o.tz * .16, o.yaw, b.w + .8, .22, .18, steel); } else { put(-(e + .35) + b.w * .1, 2.5); post(-(e + .35), 2.6); }
    }
    if (two) { for (let s = Math.ceil(k.s0 / 1000) * 1000 + 300; s < k.s1; s += 1000) if (m.limAt(s) >= 80 && !m.tunnel(s) && !m.bridge(s)) { const d = -(C.e(s) + C.sh(s) + .7); if (m.ground(s, d) > 1) continue; C.at(k, s, d, o); Q.stamp(C.S.phone, o.x, o.y - .1, o.z, o.yaw); } return; }
    this.bends(k, C);
  }
  // the hill road: chevrons round the sharp bends, a warning and SLOW on the road before them
  bends(k, C) {
    const R = this.map.road, o = {}; this.art ||= texture(signs(), { repeat: false }); this.artM ||= basic({ map: this.art, side: THREE.DoubleSide, alphaTest: .4, color: new THREE.Color().setScalar(this.night ? .7 : 1) }); this.paintM ||= lam({ map: this.art, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }); const cards = [], flats = [], Q = k.S('solid'), pole = C.S.pole, here = s => s >= k.s0 && s < k.s1;
    const put = (n, s, d, y, w, turn, flip) => { C.at(k, s, d, o); const g = signCard(n, w, w); if (flip) g.scale(-1, 1, 1); const y0 = o.y - o.b * d; cards.push(tint(g.rotateY(o.yaw + turn).translate(o.x - o.tx * .04, y0 + y, o.z - o.tz * .04), '#ffffff')); Q.stamp(pole, o.x, y0 - .5, o.z, 0, .9, y + w / 2 + .5, .9, [.62, .64, .65]); k.keep.push([o.x, o.z, .7]); };
    const paint = (s, d, back) => { if (!here(s) || s < 8 || s > R.length - 8) return; const g = signCard('slow', 2.0, 5.2).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { C.at(k, s - P.getZ(i) * (back ? -1 : 1), d + P.getX(i) * (back ? -1 : 1), o); P.setXYZ(i, o.x, o.y + .012, o.z); } g.computeVertexNormals(); flats.push(g); };
    for (const [a, b, sg] of C.bends) { if (b < k.s0 - 60 || a > k.s1 + 60) continue; for (let s = a + 5, i = 0; s < b; s += 12, i++) if (here(s)) put('chev', s, -sg * (C.line({ i: Math.min(R.n - 1, Math.round(s / R.ds)) }, sg < 0) === 2 ? 4.35 : 5.0), 1.25, .62, sg * .5, sg < 0); if (here(a - 44)) put('bend', a - 44, -4.85, 2.2, .85, .06, sg < 0); paint(a - 26, -1.9, false); paint(b + 26, 1.9, true); }
    if (cards.length) { const m = new THREE.Mesh(merge(cards), this.artM); m.matrixAutoUpdate = false; k.g.add(m); } if (flats.length) { const m = new THREE.Mesh(merge(flats), this.paintM); m.matrixAutoUpdate = false; m.renderOrder = 1; k.g.add(m); }
  }
  dispose() { for (const t of this.rounds.values()) t.dispose(); this.art?.dispose(); this.artM?.dispose(); this.paintM?.dispose(); }
}
