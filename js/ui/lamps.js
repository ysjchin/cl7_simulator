// 錶板燈號: the meter laid flat. Turn the key, unbuckle, open a door, and see which lights answer and what they mean.
import { h, tap, symbol } from './dom.js';
import { pane, pick } from './panes.js';
import { LAMPS, HUE } from '../data/lamps.js';
import { CL, faceArt, liveArt } from '../car/cluster.js';
import { Electrics } from '../drive/electrics.js';
import { Vehicle } from '../sim/vehicle.js';

const KEYS = [[0, '鎖'], [1, 'ACC'], [2, 'ON'], [3, '著車']], TELL = ['抽匙位。車熄晒，軚會鎖住。', '有音響同點煙位，引擎仲未通電。', '每盞燈亮一陣，證明燈膽冇壞。之後剩返充電、機油、引擎同電動軚，等著車。', '打著之後，條匙自己彈返 ON，嗰四盞燈就應該熄。'];
const LEVEL = { red: '紅燈：停低先', amber: '黃燈：盡快檢查', green: '開咗，或者正常', blue: '開咗，或者正常' };

// from: the drive this was opened from, so the picture starts out the same as the car
export function lampsPane(app, { from = null, onclose } = {}) {
  if (!from && (app.idle || app.priming)) { app.ignition(); app.dying = null; }
  const S = app.st.set, v = new Vehicle(app.stage.spec), el = new Electrics({ lamps: from ? from.el.beam : 0, sweep: app.sweep, odo: from ? from.el.odo : app.st.odo }); let picked = '', key = 0, dirty = true, live = true, last = performance.now(), was = '';
  v.reset({ x: 0, z: 0, yaw: 0, running: !!from?.car.on }); v.ctl.hand = from ? from.input.hand : 1; v.ctl.clutch = 1; if (from) { Object.assign(el, { key: from.el.key, t: 99, belt: from.el.belt, fog: from.el.fog, high: from.el.high, temp: from.el.temp, ran: from.el.ran, km: 0 }); key = el.key; }

  const face = h('canvas', { role: 'img', 'aria-label': 'CL7 錶板' }), over = h('canvas', { 'aria-hidden': 'true' }), box = h('div', { class: 'meter' }, face, over), say = h('div', { class: 'tell', role: 'status', 'aria-live': 'polite' });
  const cells = [...LAMPS, { id: 'test', name: '全部著' }].map(l => tap(h('button', { type: 'button', class: 'lampb', 'data-id': l.id, 'aria-pressed': 'false', 'aria-label': l.name, title: l.name, style: { '--c': HUE[l.hue] || '#f7f6f2' } }, symbol(l.id)), () => choose(l.id))), grid = h('div', { class: 'lampg', role: 'group', 'aria-label': '每盞燈' }, cells);
  const choose = id => {
    picked = picked === id ? '' : id; el.show = picked === 'test' ? 'all' : picked; dirty = true; for (const c of cells) c.setAttribute('aria-pressed', String(c.dataset.id === picked)); const l = LAMPS.find(l => l.id === picked);
    say.replaceChildren(...(l ? [h('b', { style: { '--c': HUE[l.hue] } }, h('i'), l.name, h('small', {}, LEVEL[l.hue])), h('p', {}, l.text)] : [h('b', {}, picked ? '十七盞燈一齊著' : '撳一盞燈，睇佢講乜'), h('p', {}, '紅色：停低先。黃色：盡快檢查。綠色同藍色：話你知開咗啲乜。')]));
  };
  const keys = pick('鎖匙', KEYS.map(([k, t]) => [k, t, TELL[k]]), key, k => { if (k === 3) { if (v.on || v.crank > 0) return false; el.turnKey(2); v.start(); } else { if (k < 2) v.stop(); el.turnKey(k); } key = k; dirty = true; if (picked) choose(picked); });
  const toggles = h('div', { class: 'chips', role: 'group', 'aria-label': '試下' }, [['hand', '拉手掣', () => v.ctl.hand, () => { v.ctl.hand = v.ctl.hand ? 0 : 1; }], ['belt', '唔扣安全帶', () => !el.belt, () => el.toggle('belt')], ['door', '車門開住', () => el.door, () => el.toggle('door')], ['boot', '尾箱開住', () => el.boot, () => el.toggle('boot')]].map(([, t, get, flip]) => { const b = h('button', { type: 'button', 'aria-pressed': String(!!get()) }, t); return tap(b, () => { flip(); b.setAttribute('aria-pressed', String(!!get())); if (picked) choose(picked); }); }));
  tap(box, e => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * CL.px, y = (e.clientY - r.top) / r.height * CL.py; let best = null; for (const l of LAMPS) { const d = Math.hypot(l.at[0] - x, l.at[1] - y); if (d < 90 && (!best || d < best.d)) best = { d, id: l.id }; } if (best && best.id !== picked) choose(best.id); else if (picked) choose(picked); });

  const fit = () => { const W = Math.min(CL.px, Math.round(box.clientWidth * Math.min(devicePixelRatio || 1, 3))); if (!W || face.width === W) return; for (const c of [face, over]) { c.width = W; c.height = Math.round(W * CL.py / CL.px); } faceArt(face.getContext('2d'), W); dirty = true; };
  const loop = t => {
    if (!live) return; requestAnimationFrame(loop); const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; if (!dt || document.hidden) return; fit(); for (let i = 0, n = Math.max(1, Math.round(dt * 1000)); i < n; i++) v.step(dt / n); v.events.length = 0; el.update(dt, v);
    for (const k of el.ev.splice(0)) if (S.chime || !['tick', 'tock', 'chime'].includes(k)) app.sound.event(k); app.sound.frame(v, 'cabin'); if (key === 3 && v.crank <= 0) { key = 2; keys.set(2); }
    const D = el.dial, now = [Math.round(v.rpm / 12), D.glow.toFixed(2), D.sweep.toFixed(3), D.fuel.toFixed(3), D.temp.toFixed(3), LAMPS.map(l => (el.lit[l.id] ? 1 : 0)).join('')].join(); if ((dirty || now !== was) && over.width) { dirty = false; was = now; liveArt(over.getContext('2d'), over.width, { rpm: v.rpm, kmh: 0, odo: el.odo, trip: el.km, dial: D, lit: el.lit }); for (const c of cells) c.dataset.lit = el.lit[c.dataset.id] ? 1 : 0; }
  };
  const d = pane('錶板燈號', [box, say, grid, keys, toggles], { cls: 'tall dials', onclose: () => { live = false; app.sound.hush(); onclose?.(); } }); choose(''); if (from) { el.update(.001, v); const l = LAMPS.find(l => el.lit[l.id] && !['left', 'right'].includes(l.id)); if (l) choose(l.id); } requestAnimationFrame(loop); return d;
}
