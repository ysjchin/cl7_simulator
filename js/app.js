// CL7 工房: workshop on one side, road on the other. This file only connects the pieces.
import './compat.js';
import { Stage, CAMS } from './stage.js';
import { Sound } from './audio/sound.js';
import { Session } from './drive/session.js';
import { Electrics } from './drive/electrics.js';
import { Controls, tilt } from './drive/controls.js';
import { Coach, DRILLS } from './drive/coach.js';
import { Hud } from './ui/hud.js';
import { Garage } from './ui/garage.js';
import { sitesPane, platePane, dynoPane, settingsPane, pausePane, gotPane, lampsPane, note } from './ui/panes.js';
import { h, time } from './ui/dom.js';
import { Vehicle } from './sim/vehicle.js';
import { measure, onPaper } from './sim/bench.js';
import { stockBuild } from './data/parts.js';
import { load, save, flush, toCode, fromCode } from './save.js';
import { loadMap } from './world/sites.js';
import { STARTS } from './data/places.js';

// ---- measuring a build off the main thread, or on it where workers are not allowed ------------------
class Bench {
  constructor() { this.id = 0; this.cb = new Map(); try { this.w = new Worker(new URL('./sim/worker.js', import.meta.url), { type: 'module' }); this.w.onmessage = e => { const f = this.cb.get(e.data.id); this.cb.delete(e.data.id); f?.(e.data.out); }; this.w.onerror = () => { this.w = null; for (const [id, f] of this.cb) { this.cb.delete(id); f.again(); } }; } catch { this.w = null; } }
  run(build, f) { const b = JSON.parse(JSON.stringify(build)), id = ++this.id, slow = () => setTimeout(() => f(measure(b)), 30); if (!this.w) return slow(); const g = o => f(o); g.again = slow; this.cb.set(id, g); this.w.postMessage({ id, build: b }); }
}

const frames = async n => { for (let i = 0; i < n; i++) await new Promise(r => { const t = setTimeout(r, 400); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); };
const STILL = { on: false, crank: 0, u: 0, ctl: { steer: 0, hand: 1 } };                                   // the car in the workshop with nobody at the pedals

class Drive {
  constructor(app) {
    const st = app.st, S = st.set; this.app = app; this.world = app.stage.drive(S.site, { slope: S.site === 'lane' ? S.slope : 0, traffic: S.traffic, night: S.night, from: S.from, back: S.site === 'touge' && S.back }); app.stage.view = CAMS.includes(S.view) ? S.view : 'cabin';
    this.s = new Session({ spec: app.stage.spec, world: this.world, site: S.site, mode: S.mode, steer: this.steer(S), sweep: app.sweep, odo: st.odo, lamps: this.world.sky.p.lights ? 2 : 0 }); this.best = st.best[st.sheet] ||= {}; this.coach = new Coach(this.s, st.done, id => { app.save(); this.hud.pop('✓'); note(`練習完成：${DRILLS.find(d => d.id === id).name}`); });
    this.hud = new Hud(this.s, this.coach, S, this.best, { menu: () => app.pause(), camera: () => this.camera(), sound: () => { S.sound = !S.sound; app.applySettings(); app.save(); }, sw: (k, on) => this.sw(k, on), lamps: () => app.pause(lampsPane) });
    this.ctl = new Controls(this.s, S, { gear: (why, g) => { if (!why && S.mode !== 'auto') app.sound.event('clunk'); void g; }, menu: () => app.pause(), camera: () => this.camera(), start: why => { if (why === 'clutch') this.coach.say('warn', '踩低極子先', '入咗波，要踩盡極子先著到車。', 2.4); }, big: t => this.hud.pop(t), lane: d => this.s.shiftLane(d), sw: (k, on) => this.sw(k, on) });
    this.root = h('main', { class: 'drive', 'data-mode': S.mode, 'data-site': S.site, 'data-view': app.stage.view }, this.hud.over, this.hud.board, this.ctl.root); this.swipe(this.hud.over); this.fit(); this.slowT = 0;
  }
  // stalks and dashboard switches, from the screen or the keyboard
  sw(k, on = true) {
    const e = this.s.el; if (k === 'horn') { e.horn = on; return; } if (!on) return;
    if (k === 'left' || k === 'right') { if (e.signal(k === 'left' ? -1 : 1)) this.coach.say('warn', '未開匙', '指揮燈要開咗匙先閃。死火燈就幾時都得。', 2.4); } else if (k === 'hazard') e.warn(); else if (k === 'lamps') e.lamps(); else if (k === 'high') { if (e.main()) note('高燈閃一閃。要長開，先開大燈。'); } else if (k === 'fog') e.mist(); else if (k === 'belt') e.toggle('belt');
  }
  steer(S) { return S.steerBy === 'auto' ? 'auto' : 'assist'; }
  slope(v) { this.world.setSlope?.(v); this.s.reset({ here: false, running: this.s.car.on }); this.coach.L = null; }
  restart() { this.s.reset({ here: false, running: this.s.mode !== 'manual' }); this.coach.L = this.coach.J = this.coach.msg = null; this.coach.trace.length = 0; }
  camera() { const g = this.app.stage, S = this.app.st.set; g.view = CAMS[(CAMS.indexOf(g.view) + 1) % CAMS.length]; if (g.view !== 'orbit') S.view = g.view; g.eye.yaw = null; this.app.save(); this.root.dataset.view = g.view; note({ cabin: '車廂', dash: '錶板近鏡，撳錶板睇燈號', hood: '車頭', chase: '車尾', orbit: '環繞，拖畫面轉角度' }[g.view]); }
  // sideways on the picture changes lane, or turns the outside camera
  swipe(el) { let p = null; const g = this.app.stage; el.addEventListener('pointerdown', e => { if (e.target !== el) return; p = [e.clientX, e.clientY, false]; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', e => { if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (g.view === 'orbit') { const o = g.free ||= { yaw: .6, pitch: .16, dist: 6.2 }; o.yaw -= dx * .008; o.pitch = Math.max(.02, Math.min(1.2, o.pitch + dy * .005)); p[0] = e.clientX; p[1] = e.clientY; } else if (!p[2] && Math.abs(dx) > 46) { p[2] = true; this.s.shiftLane(Math.sign(dx)); } }); el.addEventListener('pointerup', e => { if (p && !p[2] && g.view === 'dash' && e.clientY > el.getBoundingClientRect().top + el.clientHeight * .5) this.app.pause(lampsPane); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { p = null; }); }
  fit() { this.hud.showTrace = this.app.st.set.trace && this.s.mode === 'manual'; this.root.classList.toggle('notrace', !this.hud.showTrace); }
  settings() { const S = this.app.st.set; this.s.steer = this.steer(S); this.ctl.root.dataset.lever = S.lever; this.ctl.root.dataset.shift = S.shift; this.ctl.hint(); this.hud.sound(S.sound); this.fit(); }
  record(k, v, better = (a, b) => a < b) { const o = this.best[k]; if (o === undefined || better(v, o)) { this.best[k] = v; this.app.save(); return true; } return false; }
  frame(dt) {
    const { s, coach, app } = this, snd = app.sound; this.ctl.read(dt); s.update(dt);
    for (const e of s.events.splice(0)) {
      if (e.type === 'switch') { if (app.st.set.chime || !['tick', 'tock', 'chime'].includes(e.k)) snd.event(e.k); continue; }
      coach.event(e); if (e.type === 'grind') snd.event('grind'); else if (e.type === 'hit' || e.type === 'crash') { snd.event('hit'); } else if (e.type === 'gear' && s.mode === 'auto') snd.event('click');
      else if (e.type === 't100' && s.site !== 'lane') { const n = this.record('t100', e.t); if (s.site !== 'highway') continue; coach.say('good', `0–100：${e.t.toFixed(2)} 秒`, n ? '新紀錄。' : `最快 ${this.best.t100.toFixed(2)} 秒。`, 3); } else if (e.type === 't400' && s.site === 'highway') { const n = this.record('t400', e.t); coach.say('good', `0–400：${e.t.toFixed(2)} 秒`, `尾速 ${e.v.toFixed(0)} km/h。${n ? '新紀錄。' : `最快 ${this.best.t400.toFixed(2)} 秒。`}`, 5); }
      else if (e.type === 'b100') { this.hud.b100 = e.d; const n = s.site === 'highway' && this.record('b100', e.d); coach.say('good', `100–0：${e.d.toFixed(1)} 米`, `用咗 ${e.t.toFixed(1)} 秒。${n ? '新紀錄。' : ''}`, 4); } else if (e.type === 'lap') { this.hud.lastLap = e.t; const k = this.hud.key, old = this.best[k], clean = !e.hits, n = clean && this.record(k, e.t); if (n) this.best[`${k}s`] = e.splits; coach.say('good', `到終點：${time(e.t)}`, `${!clean ? `撞過 ${e.hits} 次，唔計紀錄。` : n ? (old ? `快咗 ${(old - e.t).toFixed(2)} 秒，新紀錄。` : '第一個紀錄。') : `差 ${(e.t - old).toFixed(2)} 秒。`}前面封路，收慢停低。`, 7); }
      else if (e.type === 'split') { const was = this.best[`${this.hud.key}s`]?.[e.n], d = e.t - was; coach.say(!(d > 0) ? 'good' : 'warn', `${e.name}：${time(e.t)}`, was ? `${d <= 0 ? '快' : '慢'} ${Math.abs(d).toFixed(2)} 秒。` : '', 3.4); }
    }
    coach.update(dt); this.hud.update(dt); const g = app.stage, o = g.free; snd.frame(s.car, g.view, { scrape: s.scrape, ang: g.view === 'orbit' && o ? o.yaw : Math.PI, horn: s.el.horn }); g.frame(dt, s);
  }
  end() { this.ctl.destroy(); this.root.remove(); this.app.sound.hush(); }
}

class App {
  constructor() {
    this.st = load(); this.canvas = document.getElementById('view'); this.stage = new Stage(this.canvas); this.sound = new Sound(); this.bench = new Bench(); this.screen = 'garage'; this.paused = false; this.until = 0; this.idle = null; this.stockFig = onPaper(stockBuild()); this.fig = {};
    this.el = new Electrics({ sweep: this.sweep, odo: this.st.odo }); this.garage = new Garage(this); document.body.append(this.garage.root); this.applySettings(); this.stage.setBuild(this.st.builds[this.st.sheet]); this.stage.garage(); for (const q of [this.stage.shop.ready, document.fonts?.ready]) q?.then(() => this.wake()); this.garage.draw(); this.measure(); this.bench.run(stockBuild(), f => { this.stockFig = f; this.garage.figures(this.fig, f); });
    this.resize(); addEventListener('resize', () => this.resize()); globalThis.visualViewport?.addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => { tilt.seen = false; setTimeout(() => this.resize(), 120); });
    const un = () => this.sound.unlock(); for (const n of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(n, un, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(this.st); this.sound.ctx?.suspend().catch(() => {}); if (this.screen === 'drive' && !this.paused) this.pause(); } else { this.sound.unlock(); this.awake(); this.wake(); } }); addEventListener('pagehide', () => flush(this.st)); for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; note('畫面暫停咗，返嚟緊。'); }); this.canvas.addEventListener('webglcontextrestored', () => {
      // reflections only lived on the graphics chip: start afresh (builds and records are saved), but never in a loop
      let was = 0; try { was = +sessionStorage.cl7again || 0; sessionStorage.cl7again = Date.now(); } catch { was = Date.now(); }
      if (Date.now() - was > 60000) { flush(this.st); location.reload(); } else { this.lost = false; this.wake(); }
    });
    setTimeout(() => { if (this.st.set.site !== 'lane') loadMap(this.st.set.site, this.st.set.back).catch(() => {}); }, 2500);           // have the road ready before anyone asks for it
    this.last = performance.now(); requestAnimationFrame(t => this.loop(t)); const m = /^#b=(.+)$/.exec(location.hash), b = m && fromCode(m[1]); if (b) { history.replaceState(null, '', location.pathname + location.search); gotPane(this, b); }
  }
  get sweep() { return this.st.builds[this.st.sheet].parts.gauge === 'sweep'; }
  // ---- job sheet
  change(b) { this.st.builds[this.st.sheet] = b; this.stage.setBuild(b); this.el.sweep = this.sweep; if (this.idle) this.idle.setSpec(this.stage.spec); this.garage.plate(b.plate); this.measure(); this.save(); this.wake(900); }
  pick(id) { this.st.sheet = id; this.change(this.st.builds[id]); this.garage.view('home'); this.garage.draw(); }
  measure() { const b = this.st.builds[this.st.sheet], k = JSON.stringify([b.parts, b.tune]); if (k === this.mk) return; this.mk = k; this.fig = onPaper(b); this.garage.figures(this.fig, this.stockFig); clearTimeout(this.mt); this.mt = setTimeout(() => this.bench.run(b, f => { if (this.mk === k) { this.fig = f; this.garage.figures(f, this.stockFig); } }), 160); }
  home() { this.garage.view('home'); this.garage.draw(); }
  pane(n) { this.sound.unlock(); return { sites: sitesPane, plate: platePane, dyno: dynoPane, settings: settingsPane }[n](this); }
  async share() {
    const b = this.st.builds[this.st.sheet], url = `${location.origin}${location.pathname}#b=${toCode(b)}`;
    if (self !== top) return note('呢個預覽框入面分享唔到。直接開個網站就用得。');                         // the frame's own address opens nothing for a friend
    if (navigator.share) try { return await navigator.share({ title: `CL7 工房：${b.plate}`, url }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); note('連結抄低咗，貼俾朋友就開到你呢套改裝。'); } catch { note('分享唔到。試下用 Safari 直接開呢個網頁。'); }
  }
  // sitting in the car turns the key to ON, so the warning lights go through their check; getting out takes it back
  sit(on) { if (this.idle || this.priming) return; this.el.turnKey(on ? 2 : 0); if (on) this.wake(7500); }
  // engine running in the workshop
  ignition() {
    this.sound.unlock(); const on = !this.idle && !this.priming, G = this.garage; if (on) { const cold = this.el.key < 2; this.el.turnKey(2); this.dying = null; this.priming = cold ? this.el.prime : .02; } else { this.priming = 0; if (this.idle) { this.idle.stop(); this.dying = this.idle; this.idle = null; } this.el.turnKey(this.stage.at === 'cabin' ? 1 : 0); }
    G.keyB.setAttribute('aria-pressed', String(on)); G.keyB.textContent = on ? '熄匙' : '著車'; G.revB.hidden = !on; this.wake();
  }
  // key held at ON long enough: turn it to START
  crank() { this.priming = 0; this.idle = new Vehicle(this.stage.spec); this.idle.ctl.hand = 1; this.idle.start(); this.go = 0; }
  rev(v) { this.go = v; this.wake(); }
  // ---- road
  // from the workshop, or from a road already being driven (turning round, joining somewhere else)
  async drive() {
    if (this.going) return; this.going = true;
    // iOS only grants the motion sensor while the tap is still being handled, so ask before anything slow
    const S = this.st.set, ask = S.steerBy === 'tilt' && !tilt.on ? tilt.ask() : null, sign = this.cover(S); document.activeElement?.blur?.(); this.sound.unlock(); this.sound.hush();
    try { await Promise.all([loadMap(S.site, S.back), frames(2)]); } catch { sign.remove(); this.going = false; note('地圖載入唔到。睇下部機有冇上到網，再試多次。'); return; }
    if (this.d) this.stop(); else { if (this.idle || this.priming) this.ignition(); this.dying = null; this.el.turnKey(0); this.el.ev.length = 0; this.garage.root.remove(); }
    this.screen = 'drive'; this.paused = false; document.body.dataset.screen = 'drive'; this.d = new Drive(this); document.body.append(this.d.root, sign); this.resize(); this.awake(); this.last = performance.now(); this.going = false;
    // the sign stays up until the first pictures of the road are ready
    await frames(3); sign.classList.add('off'); setTimeout(() => sign.remove(), 260); this.last = performance.now();
    ask?.then(ok => { if (!ok) { S.steerBy = 'auto'; this.d?.settings(); note('陀螺儀未允許，改咗用自動跟線。'); } });
  }
  // a road sign over the screen while the next place is being laid out
  cover(S) { const p = STARTS.find(p => p.id === S.from) || STARTS[0], [bg, a, b] = S.site === 'highway' ? [p.lim < 80 ? 'b' : 'g', p.road, `${p.name}上路`] : S.site === 'touge' ? ['b', '荃錦公路', S.back ? '石崗往荃灣' : '荃灣往石崗'] : ['b', '訓練斜路', S.slope ? `斜度 ${Math.round(S.slope * 100)}%` : '平路'], e = h('div', { class: 'cover', role: 'status' }, h('div', { class: 'board', 'data-bg': bg }, h('b', {}, a), h('span', {}, b), S.site === 'highway' ? h('i', {}, '9') : null)); document.body.append(e); return e; }
  // out of the car: keep the kilometres
  stop() { this.st.odo = this.el.base = this.d.s.el.odo; this.d.end(); this.d = null; this.save(); }
  pause(show = pausePane) { if (this.paused || this.screen !== 'drive') return; this.paused = true; this.d.ctl.paused = true; this.d.s.el.horn = false; this.sound.hush(); this.slip = show === lampsPane ? lampsPane(this, { from: this.d.s, onclose: () => this.resume() }) : pausePane(this, this.d); }
  // the warning-light pane opened from a menu rather than from the dials
  lamps() { this.sound.unlock(); return lampsPane(this, { from: this.d?.s }); }
  resume() { this.paused = false; if (this.d) this.d.ctl.paused = false; this.last = performance.now(); }
  toGarage() { if (this.d) this.stop(); tilt.stop(); this.lock?.release?.().catch(() => {}); this.lock = null; this.screen = 'garage'; this.paused = false; document.body.dataset.screen = 'garage'; document.body.append(this.garage.root); this.stage.garage(); this.home(); this.resize(); }
  async awake() { if (this.screen !== 'drive') return; try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed right now */ } }
  applySettings() { const S = this.st.set; this.sound.vol = S.vol; if (this.sound.on !== S.sound) this.sound.setOn(S.sound); if (this.stage.quality !== S.quality) { this.stage.setQuality(S.quality); this.wake(); } this.d?.settings(); }
  save() { save(this.st); }

  wake(ms = 700) { this.until = Math.max(this.until, performance.now() + ms); }
  resize() {
    const el = this.screen === 'drive' ? this.d?.hud.over : this.garage.stand; if (!el) return; const r = el.getBoundingClientRect(), w = Math.max(80, Math.round(r.width)), q = Math.max(80, Math.round(r.height)); Object.assign(this.canvas.style, { left: `${Math.round(r.left)}px`, top: `${Math.round(r.top)}px`, width: `${w}px`, height: `${q}px` }); this.stage.size(w, q); this.wake();
  }
  loop(t) {
    requestAnimationFrame(t => this.loop(t)); const ms = t - this.last; if (ms <= 0) return; const dt = Math.min(.05, ms / 1000); this.last = t; if (this.lost || document.hidden) return;
    if (this.screen === 'drive') { if (this.paused || !this.d) return; this.d.frame(dt); this.stage.tune(ms); return; }
    if (this.priming > 0 && (this.priming -= dt) <= 0) this.crank(); const v = this.idle || this.dying, S = this.stage, el = this.el;
    if (v) { v.ctl.throttle += ((this.go ? .85 : 0) - v.ctl.throttle) * Math.min(1, dt * 14); for (let i = 0, n = Math.max(1, Math.round(dt * 1000)); i < n; i++) v.step(dt / n); v.events.length = 0; }
    el.update(dt, v || STILL); for (const k of el.ev.splice(0)) if (this.st.set.chime || !['tick', 'tock', 'chime'].includes(k)) this.sound.event(k); if (v || this.priming || this.sound.ev.length) { this.sound.frame(v || (this.off ||= new Vehicle(S.spec)), S.at === 'cabin' ? 'cabin' : 'orbit', { ang: Math.PI - Math.abs(S.orbit.yaw) }); this.wake(200); if (!this.idle && v && v.we < 1) { this.dying = null; this.sound.hush(); } }
    if (t < this.until || S.goal && !S.goal.cabin || S.car.open !== S.car.openTo) S.frame(dt, null, v, el);
  }
}
const boot = () => { try { globalThis.app = new App(); document.body.classList.add('ready'); } catch (e) { console.error(e); document.getElementById('boot').textContent = '開唔到 3D 畫面。請更新 iOS（15 或以上），或者換第二個瀏覽器再試。'; } };
Promise.race([Promise.all(['500', '600', '700'].map(w => document.fonts?.load(`${w} 40px "Barlow Condensed"`))), new Promise(r => setTimeout(r, 2500))]).then(boot, boot);
