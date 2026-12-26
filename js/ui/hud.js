// What you read while driving: a rev strip in the colours of the CL7 cluster, speed, gear, the coach and the clock.
import { h, press as tap, num, time, fitCanvas } from './dom.js';
import { gearName } from '../drive/controls.js';
import { DRILLS } from '../drive/coach.js';

const F = '"Barlow Condensed", sans-serif';
export class Hud {
  // hooks: menu(), camera(), sound()
  constructor(session, coach, set, best, hooks) {
    this.s = session; this.c = coach; this.set = set; this.best = best; this.txt = {}; this.r = 0;
    this.tach = h('canvas', { class: 'tach', role: 'img', 'aria-label': '轉數錶' }); this.kmh = h('b', {}, '0'); this.gearEl = h('div', { class: 'gearno', 'aria-label': '波檔' }, 'N');
    this.strip = h('div', { class: 'strip' }, this.gearEl, this.tach, h('div', { class: 'kmh' }, this.kmh, h('small', {}, 'km/h')));
    this.ct = h('strong', {}); this.cx = h('span', {}); this.coach = h('p', { class: 'coach', role: 'status', 'aria-live': 'polite' }, this.ct, this.cx);
    this.clock = h('div', { class: 'clock' }); this.trace = h('canvas', { class: 'trace', 'aria-hidden': 'true' }); this.big = h('div', { class: 'big', 'aria-hidden': 'true' }); this.warn = h('div', { class: 'bend', 'aria-hidden': 'true' }, h('i'), h('b'), h('small', {}, 'km/h'));
    const ic = d => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', html: d }); this.sndB = tap(h('button', { class: 'ib', 'aria-label': '聲音' }), hooks.sound); this.ic = ic;
    this.top = h('div', { class: 'top' }, tap(h('button', { class: 'ib', 'aria-label': '暫停' }, ic('<path d="M8 5v14M16 5v14"/>')), hooks.menu), tap(h('button', { class: 'ib', 'aria-label': '轉鏡頭' }, ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>')), hooks.camera), this.sndB);
    this.over = h('div', { class: 'over' }, this.top, this.clock, this.warn, this.big, this.trace); this.sound(set.sound); this.board = h('div', { class: 'hud' }, this.strip, this.coach); this.clockKind();
  }
  sound(on) { this.sndB.replaceChildren(this.ic(on ? '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>' : '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="m16.5 9.500 5 5m0-5-5 5"/>')); this.sndB.setAttribute('aria-pressed', String(on)); }
  put(el, key, v) { if (this.txt[key] !== v) { this.txt[key] = v; el.textContent = v; } }
  pop(t) { this.big.textContent = t; this.big.classList.remove('go'); void this.big.offsetWidth; this.big.classList.add('go'); }

  clockKind() {
    const s = this.s, row = (k, l) => { const v = h('b', {}, '–'); (this.ck ||= {})[k] = v; return h('div', {}, h('span', {}, l), v); }; this.ck = {}; const id = s.site;
    this.clock.replaceChildren(...(id === 'touge' ? [row('now', '今圈'), row('last', '上圈'), row('best', '最快')] : id === 'highway' ? [row('t100', '0–100'), row('t400', '0–400'), row('b100', '100–0')] : s.mode === 'manual' ? [row('dr', '練習'), row('ls', '上次起步')] : [row('t60', '0–60')]));
  }
  clocks() {
    const s = this.s, k = this.ck, R = s.run, B = this.best; if (k.now) { this.put(k.now, 'now', s.lap.on ? time(s.lap.t) : '–'); this.put(k.last, 'last', this.lastLap ? time(this.lastLap) : '–'); this.put(k.best, 'best', B.lap ? time(B.lap) : '–'); }
    if (k.t100) { this.put(k.t100, 't100', R.t100 ? R.t100.toFixed(2) : R.on ? R.t.toFixed(1) : '–'); this.put(k.t400, 't400', R.t400 ? R.t400.toFixed(2) : R.on ? R.t.toFixed(1) : '–'); this.put(k.b100, 'b100', s.brk ? `${s.brk.d.toFixed(0)} 米` : this.b100 ? `${this.b100.toFixed(1)} 米` : '–'); }
    if (k.dr) { this.put(k.dr, 'dr', `${DRILLS.filter(d => this.c.done[d.id]).length}/${DRILLS.length}`); this.put(k.ls, 'ls', this.c.last); } if (k.t60) this.put(k.t60, 't60', R.t60 ? R.t60.toFixed(2) : R.on ? R.t.toFixed(1) : '–');
  }

  // the printed part of the rev strip, redrawn only when its size or the limiter changes
  dial(W, H, d) {
    const lim = this.s.car.s.engine.limiter, max = Math.ceil((lim + 350) / 1000) * 1000, k = `${W}x${H}:${lim}`; if (this.dk === k) return; this.dk = k; this.max = max; const c = this.face ||= document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), P = this.pad = 9 * d, X = r => P + r / max * (W - 2 * P), y1 = H - 13 * d;
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(212,24,30,.95)'; g.fillRect(X(lim), y1 - 5 * d, X(max) - X(lim), 5 * d); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (let r = 0; r <= max; r += 250) { const m = r % 1000 === 0, hf = r % 500 === 0; g.fillStyle = r >= lim ? '#ff5a52' : m ? '#f7f6f2' : 'rgba(247,246,242,.5)'; const l = (m ? 10 : hf ? 7 : 4) * d, w = (m ? 2 : 1) * d; g.fillRect(X(r) - w / 2, y1 - l, w, l); if (m) { g.font = `600 ${15 * d}px ${F}`; g.fillText(String(r / 1000), X(r), y1 - 14 * d); } }
  }
  draw() {
    const c = this.s.car, cv = this.tach, d = fitCanvas(cv), W = cv.width, H = cv.height; if (!W) return; this.dial(W, H, d); const g = cv.getContext('2d'), P = this.pad, X = r => P + Math.max(0, Math.min(1, r / this.max)) * (W - 2 * P), y1 = H - 13 * d, x = X(c.rpm); g.clearRect(0, 0, W, H);
    const f = g.createLinearGradient(P, 0, x + 1, 0); f.addColorStop(0, 'rgba(226,26,32,0)'); f.addColorStop(1, c.vtecOn ? 'rgba(255,84,40,.62)' : 'rgba(226,26,32,.46)'); g.fillStyle = f; g.fillRect(P, 4 * d, Math.max(0, x - P), y1 - 4 * d); g.drawImage(this.face, 0, 0);
    if (c.gear && !c.locked && this.s.mode === 'manual' && c.gearRpm > 60) { const q = X(c.gearRpm); g.fillStyle = '#3ddc7a'; g.beginPath(); g.moveTo(q, y1 + 1 * d); g.lineTo(q - 7 * d, H - 1 * d); g.lineTo(q + 7 * d, H - 1 * d); g.fill(); g.fillRect(q - .75 * d, 4 * d, 1.5 * d, y1 - 4 * d); }
    g.fillStyle = '#ff2a2a'; g.fillRect(x - 1.5 * d, 1 * d, 3 * d, y1 + 1 * d); if (c.vtecOn) { g.font = `700 ${11 * d}px ${F}`; g.textAlign = 'right'; g.fillStyle = '#ffd9cf'; g.fillText('VTEC', x - 7 * d, 13 * d); }
  }
  graph() {
    const cv = this.trace, d = fitCanvas(cv, 2), W = cv.width, H = cv.height, T = this.c.trace, max = this.max || 9000; if (!W) return; const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); const X = i => W - (T.length - i) * W / 300, p = 5 * d, Y = v => p + (1 - v) * (H - 2 * p); g.lineJoin = 'round';
    for (const [k, col, w, m] of [[3, '#ffb020', 1.5, 1], [2, '#56d6f5', 1.75, 1], [1, '#3ddc7a', 1.75, max], [0, '#ffffff', 1.75, max]]) { g.strokeStyle = col; g.lineWidth = w * d; g.beginPath(); let pen = false; for (let i = 0; i < T.length; i++) { const v = T[i][k]; if (v === null) { pen = false; continue; } const y = Y(Math.min(1, v / m)); if (pen) g.lineTo(X(i), y); else { g.moveTo(X(i), y); pen = true; } } g.stroke(); }
  }
  update(dt) {
    const s = this.s, c = s.car; this.draw(); this.put(this.kmh, 'kmh', String(Math.round(Math.abs(c.kmh)))); const g = s.mode === 'auto' && c.gear > 0 ? `D${c.gear}` : gearName(c.gear); this.put(this.gearEl, 'g', g); const lit = c.vtecOn ? 'v' : c.cut ? 'c' : ''; if (lit !== this.lit) { this.lit = lit; this.gearEl.dataset.lit = lit; }
    this.r += dt; if (this.r > .1) { this.r = 0; const q = this.set.coach ? this.c.line() : this.c.msg && s.t < this.c.msg.until ? this.c.msg : null; this.put(this.ct, 'ct', q ? q.title : ''); this.put(this.cx, 'cx', q ? q.text : ''); const k = q?.cls || ''; if (k !== this.cl) { this.cl = k; this.coach.dataset.cls = k; } this.clocks(); this.bend(); if (this.showTrace) this.graph(); }
  }
  // advice for the next bend on the mountain road
  bend() { const s = this.s; if (s.site !== 'touge' || !this.set.line) { if (this.wk) { this.wk = ''; this.warn.dataset.k = ''; } return; } const a = s.advice(), v = Math.round(a.v / 5) * 5, k = a.v < 128 && a.x < 130 && s.car.kmh > 25 ? a.q > .72 ? 'hard' : a.q > .3 ? 'brake' : 'ok' : ''; if (k !== this.wk) { this.wk = k; this.warn.dataset.k = k; } if (k) { this.put(this.warn.children[1], 'bv', String(v)); const o = s.world.road.at(s.at.s + s.dir * a.x, 0, {}); this.warn.children[0].dataset.d = o.k * s.dir > 0 ? 'r' : 'l'; } }
}
export { num };
