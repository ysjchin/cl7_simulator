// Every surface out on the road, painted at start-up: asphalt, slopes, leaves, shop fronts, signs.
import * as THREE from '../../vendor/three/three.module.min.js';

export const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif', ZH = '"PingFang HK", "Noto Sans CJK HK", "Noto Sans HK", "Microsoft JhengHei", "Noto Sans CJK TC", sans-serif';
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9E3779B9 >>> 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }; }

// value noise that wraps at the tile edge
export function tileNoise(w, h, cx, cy, seed) {
  const r = rng(seed), g = new Float32Array(cx * cy).map(() => r()), out = new Float32Array(w * h), ax = new Int32Array(w), fx = new Float32Array(w);
  for (let x = 0; x < w; x++) { const q = x / w * cx; ax[x] = q | 0; const f = q - ax[x]; fx[x] = f * f * (3 - 2 * f); }
  for (let y = 0; y < h; y++) { const q = y / h * cy, j = q | 0, f = q - j, fy = f * f * (3 - 2 * f), a = j * cx, b = (j + 1) % cy * cx;
    for (let x = 0; x < w; x++) { const i = ax[x], k = (i + 1) % cx, t = fx[x], u = g[a + i] + (g[a + k] - g[a + i]) * t, v = g[b + i] + (g[b + k] - g[b + i]) * t; out[y * w + x] = u + (v - u) * fy; } }
  return out;
}
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
export function texture(c, { repeat = true, aniso = 8, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// per-pixel base: [r, g, b] plus blotches and grain
function ground(g, w, h, base, { blotch = [], grain = 10, seed = 5, tint = null }) {
  const im = g.createImageData(w, h), d = im.data, r = rng(seed + 77), L = blotch.map(([cx, cy, amp], i) => [tileNoise(w, h, cx, cy, seed + i * 13), amp]);
  for (let i = 0, k = 0; i < w * h; i++, k += 4) { let m = 0; for (const [n, amp] of L) m += (n[i] - .5) * amp; const q = m + (r() - .5) * grain * 2, t = tint ? L[0][0][i] : 0; for (let c = 0; c < 3; c++) d[k + c] = base[c] + q + (tint ? tint[c] * (t - .5) : 0); d[k + 3] = 255; }
  g.putImageData(im, 0, 0);
}
// painted line with a worn edge
function stripe(g, x, y, w, h, colour, r, wear = .12) {
  g.fillStyle = colour; g.globalAlpha = .92; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.save(); g.beginPath(); g.rect(x - 1, y, w + 2, h); g.clip(); g.fillStyle = 'rgba(74,76,80,.55)';
  for (let i = 0; i < w * h * wear * .05; i++) g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2.5, 1 + r() * 4); g.restore();
}

// asphalt. `lines`: [centre m, width m, colour, dash m, gap m], 0 = left edge of the strip
export function asphalt({ width, length, px = 1024, py = 1024, lines = [], tracks = [], gutter = 0, base = [102, 103, 106], cracks = 5, seed = 3 }) {
  return canvas(px, py, (g, w, h) => {
    const r = rng(seed), kx = w / width, ky = h / length;
    ground(g, w, h, base, { blotch: [[7, 7, 14], [23, 23, 10], [90, 90, 9]], grain: 15, seed });
    for (const [x, half] of tracks) { const l = g.createLinearGradient((x - half) * kx, 0, (x + half) * kx, 0); l.addColorStop(0, 'rgba(38,39,42,0)'); l.addColorStop(.5, 'rgba(38,39,42,.20)'); l.addColorStop(1, 'rgba(38,39,42,0)'); g.fillStyle = l; g.fillRect((x - half) * kx, 0, half * 2 * kx, h); }
    g.strokeStyle = 'rgba(28,28,31,.6)'; g.lineWidth = 1.6; for (let i = 0; i < cracks; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (r() - .5) * 60; y += r() * 26; g.lineTo(x, y); } g.stroke(); }
    if (gutter) for (const s of [0, 1]) { const a = s ? w - gutter * kx : 0, gw = gutter * kx; g.fillStyle = 'rgba(150,148,140,.75)'; g.fillRect(a, 0, gw, h); g.fillStyle = 'rgba(40,38,34,.35)'; for (let i = 0; i < 260; i++) g.fillRect(a + r() * gw, r() * h, 2 + r() * 7, 1 + r() * 3); g.fillStyle = 'rgba(60,60,58,.6)'; for (let y = 0; y < h; y += h / 4) g.fillRect(a, y, gw, 2); }
    for (const [c, lw, colour, dash = 0, gap = 0] of lines) { const x = (c - lw / 2) * kx; if (!dash) stripe(g, x, 0, lw * kx, h, colour, r); else for (let y = 0; y < length - .01; y += dash + gap) stripe(g, x, y * ky, lw * kx, dash * ky, colour, r); }
  });
}
export const grass = () => canvas(512, 512, (g, w, h) => {
  ground(g, w, h, [132, 136, 106], { blotch: [[6, 6, 30], [18, 18, 30], [64, 64, 36]], grain: 20, seed: 21, tint: [24, 0, 8] });
  const r = rng(8); for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, l = 3 + r() * 7; g.strokeStyle = r() < .5 ? `rgba(${40 + r() * 30},${66 + r() * 30},30,.5)` : `rgba(${130 + r() * 50},${140 + r() * 40},84,.45)`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 5, y - l); g.stroke(); }
});
// sprayed concrete slope with weep holes and rain stains, 8 m × 8 m
export const shotcrete = () => canvas(512, 512, (g, w, h) => {
  ground(g, w, h, [158, 156, 147], { blotch: [[5, 5, 30], [17, 17, 26], [70, 70, 24]], grain: 13, seed: 41 });
  const r = rng(12); for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h * .8, l = 60 + r() * 220, q = 5 + r() * 18, k = g.createLinearGradient(0, y, 0, y + l); k.addColorStop(0, `rgba(52,54,44,${.12 + r() * .2})`); k.addColorStop(1, 'rgba(52,54,44,0)'); g.fillStyle = k; g.fillRect(x, y, q, l); if (x + q > w) g.fillRect(x - w, y, q, l); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = (i + (j % 2 ? .75 : .25)) * w / 4, y = (j + .5) * h / 4; g.fillStyle = '#c9c7bf'; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); g.fillStyle = '#26251f'; g.beginPath(); g.arc(x, y, 4.6, 0, 7); g.fill(); g.fillStyle = 'rgba(40,40,32,.34)'; g.fillRect(x - 3, y + 5, 6, 46); }
});
export const concrete = () => canvas(256, 256, (g, w, h) => ground(g, w, h, [170, 168, 160], { blotch: [[4, 4, 22], [15, 15, 20]], grain: 10, seed: 61 }));

// four trees side by side, 512 × 512 each: two broad crowns, a tall one and a low clump
export const foliage = () => canvas(2048, 512, (g, W, h) => {
  const r = rng(33), w = 512, leaf = (x, y, s, a, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s, s * .52, a, 0, 7); g.fill(); };
  const kinds = [{ rx: 222, ry: 172, cy: 206, n: 46, trunk: 15, tone: [104, 116, 72] }, { rx: 200, ry: 196, cy: 226, n: 50, trunk: 13, tone: [92, 110, 74] }, { rx: 146, ry: 222, cy: 242, n: 46, trunk: 11, tone: [112, 122, 80] }, { rx: 232, ry: 128, cy: 366, n: 40, trunk: 0, tone: [100, 114, 74] }];
  kinds.forEach((k, t) => {
    g.save(); g.translate(t * w, 0); g.beginPath(); g.rect(4, 4, w - 8, h - 4); g.clip(); const cx = w / 2, T = k.tone;
    if (k.trunk) { g.strokeStyle = '#4a4238'; g.lineCap = 'round'; for (let i = 0; i < 8; i++) { g.lineWidth = k.trunk * (i ? .42 : 1); g.beginPath(); g.moveTo(cx, h); g.quadraticCurveTo(cx + (r() - .5) * 24, h - 120, cx + (r() - .5) * (i ? 250 : 20), h - 220 - r() * 110); g.stroke(); } }
    const blobs = []; for (let i = 0; i < k.n; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * .84; blobs.push([cx + Math.cos(a) * q * k.rx, k.cy + Math.sin(a) * q * k.ry, 34 + r() * 40]); }
    for (const [x, y, s] of blobs) for (let i = 0; i < 90; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * s * 1.06, d = .42 + r() * .2; leaf(x + Math.cos(a) * q, y + Math.sin(a) * q, 5 + r() * 5, r() * 3, `rgb(${T[0] * d},${T[1] * d},${T[2] * d})`); }
    blobs.sort((a, b) => a[1] - b[1] + (r() - .5) * 80);
    for (const [x, y, s] of blobs) { const warm = (r() - .5) * 16; for (let i = 0; i < 190; i++) {
      const a = r() * 6.283, q = Math.sqrt(r()) * s, dx = Math.cos(a) * q, dy = Math.sin(a) * q, up = -dy / s * .42 - dx / s * .12 + (k.cy - y) / k.ry * .22, l = Math.max(.5, .92 + up * .8 + (r() - .5) * .30);
      leaf(x + dx, y + dy, 3 + r() * 4, r() * 3, `rgb(${Math.min(255, (T[0] + warm) * l)},${Math.min(255, T[1] * l)},${Math.min(255, (T[2] - warm * .5) * l)})`);
    } }
    g.restore();
  });
});

// lettering on boards and on the road, one atlas; regions in pixels
export const SIGNS = { slow: [0, 0, 256, 512], chev: [256, 0, 256, 256], bend: [512, 0, 256, 256], start: [256, 256, 768, 128], limit: [768, 0, 256, 256], gantryA: [0, 512, 512, 256], gantryB: [512, 512, 512, 256], dist: [0, 768, 512, 128], tunnel: [512, 768, 512, 128], check: [256, 384, 768, 64] };
export const signs = () => canvas(1024, 1024, g => {
  const at = (n, f) => { const [x, y, w, h] = SIGNS[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, r = rng(5);
  const T = (s, x, y, font, c, align = 'center') => { g.font = font; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  at('slow', (w, h) => { // stretched lettering, read at a shallow angle
    g.save(); g.scale(1, 2); T('慢駛', w / 2, 66, `900 112px ${ZH}`, '#f1f0e8'); T('SLOW', w / 2, 190, `700 108px ${FONT}`, '#f1f0e8'); g.restore();
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${r() * .5})`; g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 9); } g.globalCompositeOperation = 'source-over'; });
  at('chev', (w, h) => { g.fillStyle = '#121315'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f3ec'; for (const x of [18, 128]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 46, 26); g.lineTo(x + 104, 128); g.lineTo(x + 46, 230); g.lineTo(x, 230); g.lineTo(x + 58, 128); g.fill(); } });
  at('bend', (w, h) => { g.beginPath(); g.moveTo(128, 14); g.lineTo(246, 222); g.lineTo(10, 222); g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#f7f6f0'; g.fill(); g.lineWidth = 24; g.strokeStyle = '#c8101e'; g.stroke(); g.strokeStyle = '#121315'; g.lineWidth = 17; g.beginPath(); g.moveTo(112, 200); g.bezierCurveTo(112, 150, 118, 140, 146, 128); g.stroke(); g.fillStyle = '#121315'; g.beginPath(); g.moveTo(140, 104); g.lineTo(178, 116); g.lineTo(152, 146); g.fill(); });
  at('limit', (w, h) => { g.fillStyle = '#c8101e'; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); g.fillStyle = '#f7f6f0'; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.fill(); T('50', 128, 136, `700 132px ${FONT}`, '#121315'); });
  at('start', (w, h) => { g.fillStyle = '#f4f3ec'; g.fillRect(0, 0, w, h); T('START / FINISH', w / 2, h / 2 + 4, `700 92px ${FONT}`, '#121315'); });
  at('check', (w, h) => { for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#f4f3ec' : '#17181a'; g.fillRect(i * w / 24, j * h / 2, w / 24 + 1, h / 2 + 1); } });
  const board = (n, bg, a, b, arrow) => at(n, (w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#f7f6f0'; g.lineWidth = 6; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 16); g.stroke(); T(a, w / 2, 76, `700 74px ${ZH}`, '#f7f6f0'); T(b, w / 2, 148, `600 58px ${FONT}`, '#f7f6f0'); if (arrow) { g.fillStyle = '#f7f6f0'; for (const x of arrow) { g.save(); g.translate(x, 214); g.beginPath(); g.moveTo(0, 26); g.lineTo(-30, -4); g.lineTo(-11, -4); g.lineTo(-11, -28); g.lineTo(11, -28); g.lineTo(11, -4); g.lineTo(30, -4); g.fill(); g.restore(); } } });
  board('gantryA', '#0b4f93', '九龍 新界', 'Kowloon & N.T.', [130, 256, 382]); board('gantryB', '#0b6b45', '機場', 'Airport', [150, 362]);
  at('dist', (w, h) => { g.fillStyle = '#0b6b45'; g.fillRect(0, 0, w, h); T('400 m', w / 2, h / 2 + 4, `700 104px ${FONT}`, '#f7f6f0'); });
  at('tunnel', (w, h) => { g.fillStyle = '#0b4f93'; g.fillRect(0, 0, w, h); T('隧道 Tunnel', w / 2, h / 2 + 2, `700 76px ${FONT}, ${ZH}`, '#f7f6f0'); });
});
// a w × h metre card showing sign n, facing +z
export function signCard(n, w, h) { const p = new THREE.PlaneGeometry(w, h), u = p.attributes.uv, [x, y, rw, rh] = SIGNS[n]; for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * rw) / 1024, 1 - (y + (1 - u.getY(i)) * rh) / 1024); return p; }

// ---- the city -----------------------------------------------------------------
// tower wall, 8 bays × 16 floors, windows lit at random; `night` 0..1
export const towers = (night = 1, seed = 4, wall = [172, 160, 150]) => canvas(512, 1024, (g, w, h) => {
  const r = rng(seed), bw = w / 8, fh = h / 16, k = night ? .30 : 1; g.fillStyle = `rgb(${wall.map(v => v * k | 0)})`; g.fillRect(0, 0, w, h);
  for (let f = 0; f < 16; f++) { g.fillStyle = `rgba(0,0,0,${.16})`; g.fillRect(0, f * fh, w, 5);
    for (let b = 0; b < 8; b++) { const x = b * bw, y = f * fh; g.fillStyle = b % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.10)'; g.fillRect(x, y, bw, fh);
      for (const [wx, ww] of b % 2 ? [[12, 40]] : [[8, 18], [34, 22]]) { const on = r() < (night ? .34 : 0), c = r(); g.fillStyle = on ? (c < .62 ? `rgb(255,${196 + r() * 40 | 0},${120 + r() * 50 | 0})` : c < .9 ? `rgb(${214 + r() * 30 | 0},232,255)` : 'rgb(255,150,90)') : night ? 'rgb(24,27,36)' : `rgb(${70 + r() * 30 | 0},${84 + r() * 30 | 0},${94 + r() * 30 | 0})`; g.fillRect(x + wx, y + 15, ww, 30); if (on && r() < .5) { g.fillStyle = 'rgba(60,40,30,.45)'; g.fillRect(x + wx, y + 15, ww * r(), 30); } g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + wx + ww / 2 - 1, y + 15, 2, 30); }
      if (r() < .5) { g.fillStyle = night ? 'rgb(66,66,70)' : 'rgb(206,206,202)'; g.fillRect(x + 2, y + 47, 13, 9); } } }
});
export const lightPool = (tones = ['255,196,128', '255,170,96', '255,150,80']) => canvas(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (const x of [w * .78]) for (const y of [-h / 2, h / 2, h * 1.5]) { g.save(); g.translate(x, y); g.scale(1, .62); const l = g.createRadialGradient(0, 0, 4, 0, 0, w * .98); l.addColorStop(0, `rgba(${tones[0]},1)`); l.addColorStop(.35, `rgba(${tones[1]},.48)`); l.addColorStop(1, `rgba(${tones[2]},0)`); g.fillStyle = l; g.fillRect(-w * 2, -h * 3, w * 4, h * 6); g.restore(); } });
export const glow = () => canvas(64, 64, g => { const l = g.createRadialGradient(32, 32, 1, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.18, 'rgba(255,255,255,.75)'); l.addColorStop(.45, 'rgba(255,255,255,.16)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); });

// four shop houses side by side, each 10 m wide and 16 m tall
export const facades = () => canvas(2048, 1024, (g, W, H) => {
  const r = rng(19), w = 512, m = 51.2, my = 64, Y = y => H - y * my;                    // metres up from the pavement
  const T = (s, x, y, px, c, font = ZH, wt = 900) => { g.font = `${wt} ${px}px ${font}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const shops = [
    { wall: [206, 198, 178], sign: '汽車維修', sub: 'AUTO REPAIR', bg: '#a3121f', fg: '#fff6df', kind: 'garage' },
    { wall: [160, 184, 170], sign: '五金', sub: 'HARDWARE', bg: '#135a3b', fg: '#f7e7a8', kind: 'shutter' },
    { wall: [214, 190, 176], sign: '冰室', sub: 'CAFE', bg: '#f2ead6', fg: '#b3121f', kind: 'cafe' },
    { wall: [186, 190, 196], sign: '輪胎', sub: 'TYRES', bg: '#14315f', fg: '#ffe14d', kind: 'tyres' },
  ];
  shops.forEach((S, i) => {
    g.save(); g.translate(i * w, 0); g.beginPath(); g.rect(0, 0, w, H); g.clip();
    const im = g.createImageData(w, H), d = im.data, n1 = tileNoise(w, H, 5, 9, i + 3), n2 = tileNoise(w, H, 40, 80, i + 30); for (let p = 0, q = 0; p < w * H; p++, q += 4) { const v = (n1[p] - .5) * 26 + (n2[p] - .5) * 12 + (r() - .5) * 8; d[q] = S.wall[0] + v; d[q + 1] = S.wall[1] + v; d[q + 2] = S.wall[2] + v; d[q + 3] = 255; } g.putImageData(im, i * w, 0);
    g.strokeStyle = 'rgba(70,64,56,.14)'; g.lineWidth = 1; for (let y = 0; y < H - 4.4 * my; y += 13) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // upper floors
    for (let f = 0; f < 4; f++) { const y0 = 4.9 + f * 2.95; g.fillStyle = 'rgba(60,54,46,.35)'; g.fillRect(0, Y(y0 - .25), w, 5);
      for (let b = 0; b < 3; b++) { const x = (.55 + b * 3.15) * m, ww = 2.35 * m, y = Y(y0 + 2.1), hh = 1.5 * my;
        g.fillStyle = 'rgba(40,36,30,.35)'; g.fillRect(x - 5, y - 7, ww + 10, 7); g.fillStyle = '#d9dad6'; g.fillRect(x - 3, y - 3, ww + 6, hh + 6);
        for (let k = 0; k < 3; k++) { const px = x + k * ww / 3 + 2, pw = ww / 3 - 4, l = g.createLinearGradient(0, y, 0, y + hh); l.addColorStop(0, '#6f8c9a'); l.addColorStop(.5, '#3c5058'); l.addColorStop(1, '#5a6d72'); g.fillStyle = l; g.fillRect(px, y + 2, pw, hh - 4); if (r() < .45) { g.fillStyle = `rgba(${190 + r() * 50},${180 + r() * 40},${160 + r() * 40},.75)`; g.fillRect(px, y + 2, pw * (.4 + r() * .6), hh - 4); } }
        if (r() < .62) { const ax = x + ww * (.1 + r() * .5), ay = y + hh + 10; g.fillStyle = 'rgba(40,36,30,.35)'; g.fillRect(ax + 5, ay + 6, 44, 30); g.fillStyle = '#dcdcd6'; g.fillRect(ax, ay, 44, 30); g.fillStyle = '#9b9d99'; for (let q = 0; q < 6; q++) g.fillRect(ax + 4, ay + 4 + q * 4, 26, 2); const l = g.createLinearGradient(0, ay + 30, 0, ay + 120); l.addColorStop(0, 'rgba(58,52,42,.35)'); l.addColorStop(1, 'rgba(58,52,42,0)'); g.fillStyle = l; g.fillRect(ax + 10, ay + 30, 12, 90); }
        if (r() < .3) { g.strokeStyle = '#8a8d8c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + hh + 4); g.lineTo(x + ww, y + hh + 4); g.stroke(); for (let q = 0; q < 5; q++) { g.fillStyle = ['#c65b52', '#e8e4d8', '#4e6f9c', '#d9a64a', '#6e8b69'][r() * 5 | 0]; g.fillRect(x + 8 + q * 21, y + hh + 5, 16, 22 + r() * 16); } } } }
    g.fillStyle = '#7c7f7e'; g.fillRect(w - 16, 0, 7, H - 4.4 * my); g.fillRect(8, 0, 5, H - 4.4 * my);
    // shop front
    const y1 = Y(3.45), sh = 3.45 * my; g.fillStyle = '#57534c'; g.fillRect(0, Y(4.65), w, 4.65 * my);
    if (S.kind === 'shutter') { for (let y = y1; y < H - 14; y += 9) { const l = g.createLinearGradient(0, y, 0, y + 9); l.addColorStop(0, '#b9bab4'); l.addColorStop(.6, '#8f918c'); l.addColorStop(1, '#5f615e'); g.fillStyle = l; g.fillRect(20, y, w - 40, 9); } g.fillStyle = '#6a6c69'; g.fillRect(20, H - 16, w - 40, 12); for (let k = 0; k < 5; k++) { g.save(); g.translate(60 + r() * 380, y1 + 60 + r() * 90); g.rotate((r() - .5) * .1); g.fillStyle = ['#f4f1e4', '#f6e27a', '#e9b9b9'][k % 3]; g.fillRect(-26, -34, 52, 68); g.fillStyle = 'rgba(30,30,30,.7)'; for (let q = 0; q < 5; q++) g.fillRect(-20, -26 + q * 11, 26 + r() * 14, 4); g.restore(); } }
    else {
      const l = g.createLinearGradient(0, y1, 0, H); l.addColorStop(0, S.kind === 'cafe' ? '#d9bb8c' : '#8b9296'); l.addColorStop(.4, S.kind === 'cafe' ? '#9a7850' : '#6c7276'); l.addColorStop(1, S.kind === 'cafe' ? '#5a4028' : '#43474a'); g.fillStyle = l; g.fillRect(16, y1, w - 32, sh);
      if (S.kind !== 'cafe') { g.fillStyle = '#eaf3f6'; g.fillRect(70, y1 + 26, 160, 5); g.fillRect(290, y1 + 30, 150, 5); g.fillStyle = 'rgba(210,228,236,.10)'; g.fillRect(16, y1 + 30, w - 32, 90); for (let q = 0; q < 26; q++) { g.fillStyle = ['#8a2a26', '#3b5876', '#8c7a3a', '#5b5f63', '#a9abad'][r() * 5 | 0]; g.fillRect(24 + r() * 440, y1 + 52 + r() * 70, 6 + r() * 26, 5 + r() * 16); } }
      if (S.kind === 'garage') { g.fillStyle = '#4a4d51'; g.fillRect(120, H - 150, 14, 150); g.fillRect(372, H - 150, 14, 150); g.fillStyle = '#17181a'; g.beginPath(); g.moveTo(96, H - 98); g.quadraticCurveTo(120, H - 122, 176, H - 126); g.quadraticCurveTo(206, H - 168, 262, H - 168); g.quadraticCurveTo(320, H - 166, 344, H - 126); g.quadraticCurveTo(402, H - 120, 414, H - 96); g.lineTo(414, H - 82); g.lineTo(96, H - 82); g.fill(); g.fillStyle = '#c0141f'; g.fillRect(98, H - 104, 18, 7); g.fillStyle = '#b9bcc0'; g.fillRect(420, H - 66, 56, 66); g.fillStyle = '#a3121f'; g.fillRect(422, H - 60, 52, 58); g.fillStyle = '#e6e6e6'; for (let q = 0; q < 5; q++) g.fillRect(428, H - 54 + q * 11, 40, 2); }
      if (S.kind === 'tyres') for (let c = 0; c < 6; c++) for (let q = 0; q < (c % 2 ? 6 : 4); q++) { const x = 58 + c * 78, y = H - 14 - q * 19; g.fillStyle = '#232528'; g.beginPath(); g.ellipse(x, y, 36, 11, 0, 0, 7); g.fill(); g.strokeStyle = '#6d7276'; g.lineWidth = 2; g.stroke(); }
      if (S.kind === 'cafe') { for (let q = 0; q < 4; q++) { g.fillStyle = 'rgba(255,232,190,.30)'; g.fillRect(30 + q * 118, y1 + 10, 104, sh - 60); g.strokeStyle = '#7d2f22'; g.lineWidth = 7; g.strokeRect(30 + q * 118, y1 + 10, 104, sh - 14); } g.fillStyle = '#ffe9bd'; for (let q = 0; q < 6; q++) { g.beginPath(); g.arc(70 + q * 76, y1 + 44, 9, 0, 7); g.fill(); } g.fillStyle = '#7d2f22'; g.fillRect(16, H - 52, w - 32, 52); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(16, H - 52, w - 32, 6); T('奶茶 菠蘿油 常餐', 256, y1 + 92, 30, '#8c1420'); }
    }
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(6, Y(3.55), w - 12, 14); g.fillStyle = S.bg; g.fillRect(6, Y(4.7), w - 12, 1.12 * my); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.strokeRect(10, Y(4.7) + 4, w - 20, 1.12 * my - 8); g.letterSpacing = '10px'; T(S.sign, w / 2 - (S.sign.length > 2 ? 62 : 60), Y(4.12), 54, S.fg); g.letterSpacing = '2px'; T(S.sub, w / 2 + (S.sign.length > 2 ? 168 : 128), Y(4.10), 34, S.fg, FONT, 600); g.letterSpacing = '0px';
    g.restore();
  });
});
// what those fronts give off after dark: signs, open shops, some of the flats upstairs. Same layout as above
export const facadeLights = day => canvas(1024, 512, g => {
  const r = rng(31), w = 512, H = 1024, m = 51.2, my = 64, Y = y => H - y * my; g.scale(.5, .5); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, H);
  for (let i = 0; i < 4; i++) { g.fillStyle = '#fff'; g.fillRect(i * w + 6, Y(4.7), w - 12, 1.12 * my); if (i !== 1) { const l = g.createLinearGradient(0, Y(3.45), 0, H); l.addColorStop(0, '#fff'); l.addColorStop(1, '#8c8c8c'); g.fillStyle = l; g.fillRect(i * w + 16, Y(3.45), w - 32, 3.45 * my); } }
  g.globalCompositeOperation = 'multiply'; g.drawImage(day, 0, 0, 2048, H); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { if (i !== 1) { g.fillStyle = i === 2 ? 'rgba(255,196,120,.22)' : 'rgba(200,226,240,.20)'; g.fillRect(i * w + 16, Y(3.45), w - 32, 3.45 * my); }
    for (let f = 0; f < 4; f++) for (let b = 0; b < 3; b++) { if (r() > .52) continue; const x = i * w + (.55 + b * 3.15) * m, ww = 2.35 * m, y = Y(4.9 + f * 2.95 + 2.1), hh = 1.5 * my, c = r() < .66 ? [255, 206, 138] : [214, 232, 240], q = .45 + r() * .5; for (let k = 0; k < 3; k++) { const l = g.createLinearGradient(0, y, 0, y + hh), a = q * (r() < .3 ? .45 : 1); l.addColorStop(0, `rgba(${c},${a})`); l.addColorStop(1, `rgba(${c},${a * .55})`); g.fillStyle = l; g.fillRect(x + k * ww / 3 + 2, y + 2, ww / 3 - 4, hh - 4); } } }
});
// old masonry retaining wall, 6 m × 6 m
export const masonry = () => canvas(512, 512, (g, w, h) => {
  const r = rng(27); g.fillStyle = '#5b5850'; g.fillRect(0, 0, w, h); const rows = 9, rh = h / rows;
  for (let j = 0; j < rows; j++) { let x = j % 2 ? -34 : 0; while (x < w) { const bw = 52 + r() * 40, v = 118 + r() * 46, q = r() * 12; for (const o of [0, w]) { g.fillStyle = `rgb(${v + q},${v + 2},${v - 8 - q})`; g.beginPath(); g.roundRect(x - (x + bw > w ? o : 0) + 3, j * rh + 3, bw - 6, rh - 6, 7); g.fill(); } g.fillStyle = 'rgba(255,255,240,.10)'; g.fillRect(x + 6, j * rh + 5, bw - 14, 4); g.fillStyle = 'rgba(20,20,14,.22)'; g.fillRect(x + 6, (j + 1) * rh - 9, bw - 14, 4); x += bw; } }
  const n = tileNoise(w, h, 9, 9, 3), m = tileNoise(w, h, 60, 60, 4), im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0, k = 0; i < w * h; i++, k += 4) { const moss = Math.max(0, n[i] - .56) * .8, v = (m[i] - .5) * 34 + (r() - .5) * 14; d[k] = (d[k] + v) * (1 - moss * .62); d[k + 1] = (d[k + 1] + v) * (1 - moss * .38); d[k + 2] = (d[k + 2] + v) * (1 - moss * .72); } g.putImageData(im, 0, 0);
});
export const paving = () => canvas(512, 512, (g, w, h) => { ground(g, w, h, [158, 146, 136], { blotch: [[5, 5, 22], [30, 30, 18]], grain: 10, seed: 71 }); const r = rng(4); g.strokeStyle = 'rgba(70,62,56,.7)'; g.lineWidth = 2; for (let j = 0; j < 16; j++) for (let i = 0; i < 9; i++) { const x = (i - (j % 2) * .5) * w / 8, y = j * h / 16; g.fillStyle = `rgba(${r() < .5 ? '90,60,50' : '220,214,200'},${r() * .16})`; g.fillRect(x, y, w / 8, h / 16); g.strokeRect(x, y, w / 8, h / 16); } });
