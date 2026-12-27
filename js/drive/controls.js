// Everything a thumb, a tilt, a key or a game controller can do to the car.
import { h, press as tap, tick } from '../ui/dom.js';
import { clamp } from '../sim/spec.js';

const KEYS = { KeyW: 'g', ArrowUp: 'g', KeyS: 'b', ArrowDown: 'b', Space: 'b', KeyC: 'c', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
const SWITCH = { Comma: 'left', Period: 'right', KeyL: 'lamps', KeyK: 'high', KeyF: 'fog', KeyG: 'hazard', KeyB: 'horn' };
const COL = [60, 150, 240, 330], TOP = 46, MID = 100, LOW = 154, GEARS = { 1: [0, -1], 2: [0, 1], 3: [1, -1], 4: [1, 1], 5: [2, -1], 6: [2, 1], '-1': [3, 1] };
const ORDER = [-1, 0, 1, 2, 3, 4, 5, 6]; export const gearName = g => g === 0 ? 'N' : g < 0 ? 'R' : String(g);

// ---- phone as a steering wheel --------------------------------------------------
export const tilt = {
  on: false, angle: 0, zero: 0, seen: false,
  async ask() { const D = globalThis.DeviceOrientationEvent; if (!D) return false; try { if (D.requestPermission && await D.requestPermission() !== 'granted') return false; } catch { return false; } this.listen(); return true; },
  listen() { if (this.on) return; this.on = true; addEventListener('deviceorientation', this.fn = e => this.read(e)); },
  stop() { if (this.fn) removeEventListener('deviceorientation', this.fn); this.on = false; this.seen = false; this.angle = 0; },
  read(e) {
    if (e.beta === null || e.gamma === null) return; const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, down = [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
    const o = ((screen.orientation?.angle ?? globalThis.orientation ?? 0) % 360 + 360) % 360, right = o === 90 ? -down[1] : o === 270 ? down[1] : o === 180 ? -down[0] : down[0], up = o === 90 ? down[0] : o === 270 ? -down[0] : o === 180 ? -down[1] : down[1];
    const a = Math.atan2(right, Math.max(.34, -up)); this.angle += (a - this.angle) * (this.seen ? .35 : 1); if (!this.seen) this.zero = Math.abs(a) < .5 ? a : 0; this.seen = true;
  },
  value(range = 34) { return this.seen ? clamp((this.angle - this.zero) / (range * Math.PI / 180), -1, 1) : 0; },
};

export class Controls {
  // hooks: gear(result, g), menu(), camera(), start(why), sw(name, down)
  constructor(session, set, hooks = {}) {
    this.s = session; this.set = set; this.on = hooks; this.P = { c: this.pedal(), b: this.pedal(), g: this.pedal() }; this.slide = { id: null, x0: 0, v: 0 }; this.keys = {}; this.kx = 0; this.gpad = {}; this.knob = { x: COL[1], y: MID, path: [], drag: null, off: [0, 0], want: null, block: 0, fail: 0 };
    this.root = h('div', { class: 'ctl', 'data-mode': session.mode, 'data-shift': set.shift, 'data-lever': set.lever }); this.build(); this.kd = e => this.key(e, true); this.ku = e => this.key(e, false); addEventListener('keydown', this.kd); addEventListener('keyup', this.ku);
  }
  destroy() { removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); this.root.remove(); }
  pedal() { return { v: 0, t: 0, id: null, key: false, kbd: false }; }

  build() {
    const manual = this.s.mode === 'manual', els = [];
    const pad = (k, cls, name) => { const face = h('div', { class: 'face' }, h('i')), out = h('b', { class: 'pv' }), e = h('div', { class: `pad ${cls}`, role: 'slider', 'aria-label': `${name}，向下拖係踩`, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, k === 'c' ? h('div', { class: 'bite' }, h('em', {}, '咬合')) : null, face, h('span', { class: 'pn' }, name), out); this.P[k].el = e; this.P[k].face = face; this.P[k].out = out; this.bind(e, this.P[k], k); return e; };
    if (manual) { this.swipeHint = h('div', { class: 'swh' }); const c = pad('c', 'pc', '極子'); c.append(this.swipeHint); els.push(c, this.gate()); }
    else { this.wheelEl = h('div', { class: 'mini' }, h('i')); const w = h('div', { class: 'swheel', role: 'slider', 'aria-label': '軚環，左右滑動', 'aria-valuemin': -100, 'aria-valuemax': 100, 'aria-valuenow': 0 }, this.wheelEl, h('span', { class: 'pn' }, '左右滑動扭軚')); this.bindSlide(w); els.push(w); }
    els.push(pad('b', 'pb', '迫力'), pad('g', 'pg', '油門'));
    if (this.s.mode === 'easy') { const b = (d, t, l) => { const e = h('button', { class: `paddle ${d > 0 ? 'up' : 'dn'}`, 'aria-label': l }, t); tap(e, () => this.paddle(d)); return e; }; els.push(b(-1, '−', '落波'), b(1, '+', '加波')); }
    if (this.s.mode === 'auto') { this.drn = h('div', { class: 'drn', role: 'group', 'aria-label': '波檔' }); for (const [g, t] of [[-1, 'R'], [0, 'N'], [1, 'D']]) this.drn.append(tap(h('button', { 'data-g': g }, t), () => this.auto(g))); els.push(this.drn); }
    this.startB = tap(h('button', { class: 'key' }, '著車'), () => { const why = this.s.start(); this.on.start?.(why); });
    this.handB = h('button', { class: 'hand', 'aria-pressed': 'false' }, '手掣'); let t0 = 0; tap(this.handB, () => { t0 = performance.now(); this.hand(!this.s.input.hand); }); for (const n of ['pointerup', 'pointercancel']) this.handB.addEventListener(n, () => { if (performance.now() - t0 > 320 && this.s.input.hand) this.hand(false); });
    els.push(h('div', { class: 'keys' }, this.startB, this.handB)); this.root.append(...els); this.hint(true);
    this.root.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); this.root.addEventListener('contextmenu', e => e.preventDefault());
  }
  hand(on) { this.s.input.hand = on ? 1 : 0; tick(); }
  auto(g) { const s = this.s, c = s.car; if (!c.on) return; if (g === 0) { c.gear = 0; s.drive = 0; } else if (g < 0 ? c.gear !== -1 : c.gear < 1) { if (s.box.request(c, g)) s.drive = g; else this.on.gear?.(g < 0 ? 'moving' : 'deny', g); } }
  paddle(d) { const why = this.s.paddle(d); if (!why) tick(); this.on.gear?.(why, d); }

  // a pedal: the finger's height on the pad is how far it is pressed. Sideways on brake or gas steers
  bind(el, p, k) {
    const put = e => { const r = el.getBoundingClientRect(); p.t = clamp((e.clientY - r.top) / (r.height * .92), 0, 1); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } p.id = e.pointerId; p.kbd = false; p.ax = p.lx = e.clientX; p.lt = performance.now(); p.arm = true; put(e); el.classList.add('act'); if (k !== 'c' && this.set.steerBy === 'slide' && this.s.mode === 'manual') this.grab(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== p.id) return; put(e); if (this.slide.id === e.pointerId) this.move(e, 62);
      if (k === 'c' && this.set.shift !== 'lever') { const dx = e.clientX - p.ax; if (Math.abs(e.clientX - p.lx) > 6) { p.lx = e.clientX; p.lt = performance.now(); } if (p.arm && Math.abs(dx) > 34) { p.arm = false; this.seq((dx > 0 ? 1 : -1) * (this.set.dir === 'left' ? -1 : 1)); } else if (!p.arm && Math.abs(dx) < 14) p.arm = true; } });
    const up = e => { if (e.pointerId !== p.id) return; p.id = null; el.classList.remove('act'); if (this.slide.id === e.pointerId) this.slide.id = null; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  }
  bindSlide(el) { el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } el.classList.add('act'); this.grab(e); }); el.addEventListener('pointermove', e => { if (e.pointerId === this.slide.id) this.move(e, 82); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId === this.slide.id) { this.slide.id = null; el.classList.remove('act'); } }); }
  grab(e) { const s = this.slide; s.id = e.pointerId; s.x0 = e.clientX - s.v * 70; }
  move(e, range) { const s = this.slide; let d = e.clientX - s.x0; if (d > range) { s.x0 += d - range; d = range; } else if (d < -range) { s.x0 += d + range; d = -range; } s.v = d / range; }

  // ---- H-gate ---------------------------------------------------------------------
  gate() {
    const rails = `M${COL[0]} ${MID}H${COL[3]} M${COL[0]} ${TOP}V${LOW} M${COL[1]} ${TOP}V${LOW} M${COL[2]} ${TOP}V${LOW} M${COL[3]} ${MID}V${LOW}`, label = Object.entries(GEARS).map(([g, [c, d]]) => `<text class="gt" data-g="${g}" x="${COL[c] + (g === '-1' ? 34 : 0)}" y="${g === '-1' ? LOW : d < 0 ? TOP - 32 : LOW + 33}">${gearName(+g)}</text>`).join('');
    const svg = this.svg = h('svg', { viewBox: '0 0 390 200', preserveAspectRatio: 'xMidYMid meet', html: `<defs><radialGradient id="kn" cx=".36" cy=".28" r=".9"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#cfd3d6"/><stop offset=".8" stop-color="#7d8388"/><stop offset="1" stop-color="#43484c"/></radialGradient></defs><path class="rail" d="${rails}"/><path class="slot" d="${rails}"/>${label}<g class="knob"><circle class="ring" r="27"/><circle r="23" fill="url(#kn)"/></g>` });
    this.knobEl = svg.querySelector('.knob'); this.gts = [...svg.querySelectorAll('.gt')]; const e = h('div', { class: 'gate', role: 'group', 'aria-label': '波棍：拖住波頭行 H 波位，或者直接撳數字' }, svg), K = this.knob;
    const pt = q => { const r = svg.getBoundingClientRect(), k = Math.min(r.width / 390, r.height / 200); return [(q.clientX - r.left - (r.width - 390 * k) / 2) / k, (q.clientY - r.top - (r.height - 200 * k) / 2) / k]; };
    e.addEventListener('pointerdown', q => { q.preventDefault(); const [x, y] = pt(q); if (Math.hypot(x - K.x, y - K.y) < 46) { K.drag = q.pointerId; K.path = []; K.off = [K.x - x, K.y - y]; try { e.setPointerCapture(q.pointerId); } catch { /* synthetic */ } return; }
      let best = null, bd = 60; for (const [g, [c, d]] of Object.entries(GEARS)) { const l = Math.hypot(COL[c] - x, (d < 0 ? TOP - 18 : LOW + 18) - y); if (l < bd) { bd = l; best = +g; } } if (best === null && Math.hypot(COL[1] - x, MID - y) < 40) best = 0; if (best !== null) this.ask(best); });
    e.addEventListener('pointermove', q => { if (K.drag !== q.pointerId) return; const [x, y] = pt(q); this.push(x + K.off[0], y + K.off[1]); });
    const up = q => { if (K.drag !== q.pointerId) return; K.drag = null; K.want = null; this.settle(); }; for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, up); return e;
  }
  spot(g) { return g === 0 ? [COL[1], MID] : [COL[GEARS[g][0]], GEARS[g][1] < 0 ? TOP : LOW]; }
  settle() { const K = this.knob, g = this.s.car.gear; K.path = g === 0 ? [[K.x, MID], [COL[1], MID]] : [this.spot(g)]; }
  push(px, py) {
    const K = this.knob, now = performance.now(); let nx, ny;
    if (Math.abs(K.y - MID) > 3) { nx = K.x; ny = clamp(py, nx === COL[3] ? MID : TOP, LOW); }
    else { let bd = 1e9; for (const [x, y] of [[clamp(px, COL[0], COL[3]), MID], ...COL.map((x, c) => [x, clamp(py, c === 3 ? MID : TOP, LOW)])]) { const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; nx = x; ny = y; } } }
    const c = COL.indexOf(nx), g = c < 0 || Math.abs(ny - MID) < 40 ? 0 : +Object.keys(GEARS).find(q => GEARS[q][0] === c && GEARS[q][1] === (ny < MID ? -1 : 1));
    if (g && g !== this.s.car.gear) { if (K.want === g && now - K.fail < 500) ny = ny < MID ? MID - 24 : MID + 24; else { const why = this.shift(g); if (why) { K.fail = now; K.want = g; K.block = .3; ny = ny < MID ? MID - 24 : MID + 24; } else K.want = null; } }
    else if (!g) { K.want = null; if (this.s.car.gear !== 0 && Math.abs(ny - MID) < 36) this.shift(0); }
    K.x = nx; K.y = ny;
  }
  shift(g) { const why = this.s.gear(g); if (!why) { tick(); this.hint(true); } this.on.gear?.(why, g); return why; }
  ask(g) { const K = this.knob; if (g === this.s.car.gear) return true; if (this.shift(g)) { K.block = .35; return false; } if (this.svg && !K.drag) { const t = this.spot(g), p = []; if (Math.abs(K.y - MID) > 3) p.push([K.x, MID]); p.push([t[0], MID]); if (t[1] !== MID) p.push(t); K.path = p; } return true; }
  seq(d) { const g = ORDER[ORDER.indexOf(this.s.car.gear) + d]; if (g !== undefined && this.ask(g)) this.on.big?.(gearName(g)); }
  hint() { if (!this.swipeHint) return; const i = ORDER.indexOf(this.s.car.gear), a = ORDER[i - 1], b = ORDER[i + 1], f = g => g === undefined ? '' : gearName(g), [l, r] = this.set.dir === 'left' ? [b, a] : [a, b]; this.swipeHint.innerHTML = this.set.shift === 'lever' ? '' : `<u>${f(l) && '‹ ' + f(l)}</u><u>${f(r) && f(r) + ' ›'}</u>`; }

  // ---- keys and controllers -------------------------------------------------------
  key(e, down) {
    if (this.paused || e.target?.matches?.('input,textarea') || e.metaKey || e.ctrlKey) return; const k = KEYS[e.code]; if (k) { e.preventDefault(); this.keys[k] = down; if (this.P[k]) { this.P[k].key = down; this.P[k].kbd = true; } return; } const w = SWITCH[e.code]; if (w && !e.repeat && (down || w === 'horn')) { this.on.sw?.(w, down); return; } if (!down || e.repeat) return;
    const manual = this.s.mode === 'manual', n = /^(?:Digit|Numpad)([0-6])$/.exec(e.code); if (n && manual) this.ask(+n[1]); else if (e.code === 'KeyN' && manual) this.ask(0); else if (e.code === 'KeyR' && manual) this.ask(-1); else if (e.code === 'KeyE') manual ? this.seq(1) : this.paddle(1); else if (e.code === 'KeyQ') manual ? this.seq(-1) : this.paddle(-1);
    else if (e.code === 'KeyH') this.hand(!this.s.input.hand); else if (e.code === 'Enter') { e.preventDefault(); this.on.start?.(this.s.start()); } else if (e.code === 'KeyV') this.on.camera?.(); else if (e.code === 'Escape') this.on.menu?.();
  }
  gamepad() {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return null; const b = i => g.buttons[i]?.value || 0, once = (i, f) => { const p = b(i) > .5; if (p && !this.gpad[i]) f(); this.gpad[i] = p; }, m = this.s.mode === 'manual', ax = Math.abs(g.axes[0]) > .08 ? g.axes[0] : 0;
    once(5, () => m ? this.seq(1) : this.paddle(1)); once(4, () => m ? this.seq(-1) : this.paddle(-1)); once(0, () => this.on.start?.(this.s.start())); once(1, () => this.hand(!this.s.input.hand)); once(3, () => this.on.camera?.()); once(9, () => this.on.menu?.()); return { x: ax * Math.abs(ax) ** .4, g: b(7), b: b(6), c: Math.max(b(2), g.axes[1] > .15 ? g.axes[1] : 0) };
  }

  // once a frame: turn all of that into pedal positions and draw them
  read(dt) {
    const s = this.s, I = s.input, now = performance.now(), gp = this.gamepad(), K = this.knob, sticky = this.set.pedals === 'sticky';
    for (const [k, down, up] of [['c', 5, .8], ['b', 3.4, 4], ['g', 2.4, 3.4]]) { const p = this.P[k]; if (p.id !== null) p.v = p.t; else if (p.key) p.v = Math.min(1, p.v + down * dt); else if (gp && gp[k] > .02) { p.v = gp[k]; p.kbd = false; } else if (!sticky || p.kbd) p.v = Math.max(0, p.v - (p.kbd ? up : 9) * dt); }
    { const c = this.P.c; if (c.id !== null && !c.arm && now - c.lt > 250) { c.arm = true; c.ax = c.lx; } }
    const kx = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0); this.kx += clamp(kx - this.kx, -dt * (kx ? 2.6 : 5), dt * (kx ? 2.6 : 5)); if (this.slide.id === null) this.slide.v -= clamp(this.slide.v, -dt * 6, dt * 6);
    const x = clamp(this.slide.v * (this.set.sense || 1) + this.kx + (gp?.x || 0) + (this.set.steerBy === 'tilt' ? tilt.value(38 / (this.set.sense || 1)) : 0), -1, 1); I.steer = Math.sign(x) * Math.abs(x) ** 1.25; I.throttle = this.P.g.v; I.brake = this.P.b.v; I.clutch = this.P.c.v;
    if (this.svg) {
      if (K.drag !== null && K.want !== null && I.clutch >= s.car.s.clutch.free + .18 && !this.shift(K.want)) { K.y = this.spot(K.want)[1]; K.want = null; } let st = 1700 * dt; while (K.path.length && st > 0) { const [tx, ty] = K.path[0], d = Math.hypot(tx - K.x, ty - K.y); if (d <= st) { K.x = tx; K.y = ty; K.path.shift(); st -= d; } else { K.x += (tx - K.x) / d * st; K.y += (ty - K.y) / d * st; st = 0; } } if (K.drag === null && !K.path.length && this.lastG !== s.car.gear) this.settle(); this.lastG = s.car.gear;
      K.block = Math.max(0, K.block - dt); this.knobEl.setAttribute('transform', `translate(${K.x.toFixed(1)} ${K.y.toFixed(1)})`); this.knobEl.classList.toggle('no', K.block > 0); const g = String(s.car.gear); if (this.shown !== g) { this.shown = g; for (const t of this.gts) t.classList.toggle('on', t.dataset.g === g); this.hint(); } s.lever = [(K.x - COL[1]) / 90, (K.y - MID) / 54];
    } else s.lever = null;
    for (const k of ['c', 'b', 'g']) { const p = this.P[k]; if (!p.el) continue; const q = Math.round(p.v * 100); if (q !== p.shown) { p.shown = q; p.face.style.transform = `translateY(${(p.v * 122).toFixed(1)}%)`; p.el.setAttribute('aria-valuenow', q); const e = s.car.bite(p.v), t = k === 'c' ? (e >= 1 ? '' : e <= 0 ? '分離' : `${Math.round(e * 100)}%`) : q ? `${q}%` : ''; if (t !== p.word) { p.word = t; p.out.textContent = t; } if (k === 'c') p.el.classList.toggle('in', e > 0 && e < 1); } }
    if (this.wheelEl) this.wheelEl.style.transform = `rotate(${(s.car.ctl.steer * 260).toFixed(1)}deg)`; if (this.drn) { const g = Math.sign(s.car.gear); if (g !== this.dg) { this.dg = g; for (const b of this.drn.children) b.setAttribute('aria-pressed', String(+b.dataset.g === g)); } }
    const on = s.car.on || s.car.crank > 0 || s.cranking > 0; if (on !== this.wasOn) { this.wasOn = on; this.startB.textContent = on ? '熄匙' : '著車'; this.startB.classList.toggle('on', on); } const hb = !!I.hand; if (hb !== this.wasH) { this.wasH = hb; this.handB.setAttribute('aria-pressed', String(hb)); }
  }
}
