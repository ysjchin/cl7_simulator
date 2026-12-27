// The workshop screen: the car above, the job sheet below. Three sheets hold three builds,
// like the white, yellow and pink copies in a Hong Kong garage's order book.
import { h, tap, num } from './dom.js';
import { GROUPS, PARTS, TUNE, PRESETS, stockBuild, presetBuild, optionOf } from '../data/parts.js';
import { onPaper } from '../sim/bench.js';
import { SHEETS, presetOf } from '../save.js';

const FIGS = [['ps', '馬力', 'PS', 0, 1], ['nm', '扭力', 'N·m', 0, 1], ['kg', '車重', 'kg', 0, -1], ['t100', '0–100', '秒', 2, -1], ['stop', '100–0', '米', 1, -1], ['g', '側向', 'g', 2, 1]];
const sign = (v, d) => `${v > 0 ? '+' : '−'}${num(Math.abs(v), d)}`;
const paper = onPaper(stockBuild());

export class Garage {
  // app: { st, stage, change(build), pick(sheet), pane(name), figures }
  constructor(app) {
    this.app = app; this.tab = 'set'; this.row = null; this.fig = {}; const T = (t, f, p) => tap(h('button', { class: 'pill', 'aria-pressed': p === undefined ? null : 'false' }, t), f);
    this.tools = h('div', { class: 'tools' }, this.hoodB = T('開冚', () => this.view(app.stage.car.openTo ? 'home' : 'bay'), 1), this.xrayB = T('透視', () => this.view(app.stage.car.xrayOn ? 'home' : 'under'), 1), this.cabB = T('車廂', () => this.view(app.stage.at === 'cabin' ? 'home' : 'cabin'), 1), this.keyB = T('著車', () => app.ignition(), 1));
    this.revB = h('button', { class: 'rev', hidden: true }, '撳住加油'); const rev = v => e => { e.preventDefault(); app.rev(v); this.revB.classList.toggle('down', !!v); }; this.revB.addEventListener('pointerdown', rev(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) this.revB.addEventListener(n, rev(0)); this.revB.addEventListener('contextmenu', e => e.preventDefault());
    const ic = (n, d, f) => tap(h('button', { class: 'ib', 'aria-label': n }, h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', html: d })), f);
    this.stand = h('div', { class: 'stand' }, h('div', { class: 'top' }, ic('設定', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', () => app.pane('settings')), ic('分享呢套改裝', '<path d="M12 15V4M8 7.500 12 3.500l4 4M6 11H5v9h14v-9h-1"/>', () => app.share())), this.tools, this.revB); this.orbit(this.stand);
    this.copies = h('div', { class: 'copies', role: 'tablist', 'aria-label': '工作單' }, SHEETS.map(s => tap(h('button', { role: 'tab', 'data-id': s.id }, s.name), () => app.pick(s.id))));
    this.plateB = h('button', { class: 'plate', title: '改車牌' }); tap(this.plateB, () => app.pane('plate')); this.edge = h('div', { class: 'edge' }, this.copies, this.plateB); this.figEl = h('dl', { class: 'figs' }, FIGS.map(([k, l]) => { const v = h('b', {}, '–'), u = h('small', {}); this.fig[k] = [v, u]; return h('div', {}, h('dt', {}, l), h('dd', {}, v, u)); }));
    this.tabs = h('div', { class: 'groups', role: 'tablist', 'aria-label': '改裝項目' }, [{ id: 'set', name: '成套' }, ...GROUPS].map(g => tap(h('button', { role: 'tab', 'data-id': g.id }, g.name), () => { this.tab = g.id; this.row = null; this.draw(); this.list.scrollTop = 0; })));
    this.list = h('div', { class: 'list' }); this.list.addEventListener('click', e => this.click(e)); this.list.addEventListener('input', e => this.slide(e));
    this.sheet = h('section', { class: 'sheet', 'aria-label': '改裝工作單' }, this.figEl, this.tabs, this.list,
      h('footer', { class: 'bar' }, tap(h('button', { class: 'line' }, '馬力機'), () => app.pane('dyno')), tap(h('button', { class: 'go' }, '開車'), () => app.pane('sites'))));
    this.root = h('main', { class: 'garage' }, this.stand, this.edge, this.sheet);
  }
  get build() { const s = this.app.st; return s.builds[s.sheet]; }

  // turn the car with a finger, pinch to come closer
  orbit(el) {
    const P = new Map(), S = this.app.stage; let gap = 0; el.addEventListener('pointerdown', e => { if (e.target !== el) return; el.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
    el.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; if (P.size === 1) S.drag(e.clientX - p[0], e.clientY - p[1]); p[0] = e.clientX; p[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) S.zoom(gap / d); gap = d; } this.app.wake(); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { P.delete(e.pointerId); gap = 0; }); el.addEventListener('wheel', e => { e.preventDefault(); S.zoom(1 + Math.sign(e.deltaY) * .07); this.app.wake(); }, { passive: false });
  }
  view(name) { const S = this.app.stage, c = S.car; c.openTo = name === 'bay' ? 1 : 0; c.xray(name === 'under'); S.look(name); this.hoodB.setAttribute('aria-pressed', String(name === 'bay')); this.xrayB.setAttribute('aria-pressed', String(name === 'under')); this.cabB.setAttribute('aria-pressed', String(name === 'cabin')); this.app.wake(1600); this.app.sit(name === 'cabin'); }

  // ---- the sheet
  draw() {
    const st = this.app.st, b = this.build; this.root.dataset.sheet = st.sheet; for (const t of this.copies.children) t.setAttribute('aria-selected', String(t.dataset.id === st.sheet)); for (const t of this.tabs.children) t.setAttribute('aria-selected', String(t.dataset.id === this.tab));
    this.plate(b.plate); this.list.replaceChildren(...(this.tab === 'set' ? this.sets() : this.parts()));
  }
  plate(t) { this.plateB.textContent = t; this.plateB.setAttribute('aria-label', `車牌 ${t}，撳一下改`); const r = this.list?.querySelector('[data-plate] .ov'); if (r) r.textContent = t; }
  sets() {
    const now = presetOf(this.build); return [h('p', { class: 'hint' }, '揀一套做起步，再逐樣改。三張單各存一套，隨時對比。'), ...PRESETS.map(p => { const f = onPaper(presetBuild(p.id)); return h('button', { class: 'opt set', role: 'radio', 'aria-checked': String(p.id === now), 'data-set': p.id }, h('i', { class: 'tick' }), h('span', { class: 'on' }, p.name, h('small', {}, p.note || '')), h('span', { class: 'dv' }, h('b', {}, `${num(f.ps)} PS`), h('small', {}, `${num(f.kg)} kg`))); })];
  }
  parts() {
    const b = this.build, out = []; if (this.tab === 'body') out.push(h('div', { class: 'row' }, h('button', { class: 'head', 'data-plate': 1 }, h('span', { class: 'pn' }, '車牌'), h('span', { class: 'ov' }, b.plate)))); if (this.tab === 'cabin') out.push(h('div', { class: 'row' }, h('button', { class: 'head', 'data-lamps': 1 }, h('span', { class: 'pn' }, '錶板燈號'), h('span', { class: 'ov oem' }, '每盞燈講乜')))); for (const p of PARTS.filter(p => p.group === this.tab)) {
      const o = optionOf(b, p.id), open = this.row === p.id, k = `o-${p.id}`; out.push(h('div', { class: `row${open ? ' open' : ''}` }, h('button', { class: 'head', 'aria-expanded': String(open), 'aria-controls': k, 'data-row': p.id }, h('span', { class: 'pn' }, p.name), h('span', { class: `ov${o === p.options[0] ? ' oem' : ''}` }, o.c ? h('i', { class: 'sw', style: { '--c': o.c } }) : null, o.name)), open ? h('div', { class: 'opts', role: 'radiogroup', 'aria-label': p.name, id: k }, this.options(p, o)) : null));
      for (const t of TUNE.filter(t => t.needs[0] === p.id && b.parts[p.id] === t.needs[1])) out.push(this.tune(t));
    } return out;
  }
  options(p, cur) {
    const b = this.build, f0 = onPaper(b); return p.options.map(o => { const f = o === cur ? f0 : onPaper({ ...b, parts: { ...b.parts, [p.id]: o.id } }), dp = Math.round(f.ps) - Math.round(f0.ps), dk = Math.round(f.kg - f0.kg), diff = [dp ? `${sign(dp, 0)} PS` : '', dk ? `${sign(dk, 0)} kg` : ''].filter(Boolean);
      return h('button', { class: 'opt', role: 'radio', 'aria-checked': String(o === cur), 'data-part': p.id, 'data-opt': o.id }, h('i', { class: 'tick' }), h('span', { class: 'on' }, o.c ? h('i', { class: 'sw', style: { '--c': o.c } }) : null, o.name, o.note ? h('small', {}, o.note) : null), diff.length ? h('span', { class: 'dv' }, diff.map(d => h('small', {}, d))) : null); });
  }
  tune(t) { const v = this.build.tune[t.id], show = x => `${num(x, t.step < 1 ? 2 : 0)} ${t.unit}`; return h('label', { class: 'tune' }, h('span', {}, t.name), h('input', { type: 'range', min: t.min, max: t.max, step: t.step, value: v, 'data-tune': t.id }), h('output', {}, show(v))); }
  slide(e) { const id = e.target.dataset?.tune; if (!id) return; const t = TUNE.find(t => t.id === id), v = +e.target.value, b = this.build; b.tune[id] = v; e.target.nextSibling.textContent = `${num(v, t.step < 1 ? 2 : 0)} ${t.unit}`; this.app.change(b); if (id !== 'vtec' && id !== 'limiter' && this.app.stage.car.xrayOn) this.view('side'); }
  click(e) {
    const el = e.target.closest('button'); if (!el) return; const d = el.dataset, b = this.build; if (d.plate) return this.app.pane('plate'); if (d.lamps) return this.app.lamps();
    if (d.set) { const n = presetBuild(d.set, b.plate); n.plateStyle = b.plateStyle; n.parts.paint = b.parts.paint; this.app.change(n); this.view('home'); this.draw(); }
    else if (d.row) { this.row = this.row === d.row ? null : d.row; this.draw(); if (this.row) { this.view(PARTS.find(p => p.id === d.row).view); this.list.querySelector('.row.open')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
    else if (d.opt) { b.parts[d.part] = d.opt; this.app.change(b); this.draw(); }
    this.list.querySelector(d.set ? `[data-set="${d.set}"]` : d.opt ? `[data-part="${d.part}"][data-opt="${d.opt}"]` : `[data-row="${d.row}"]`)?.focus({ preventScroll: true });
  }
  // figures: the paper ones at once, the driven ones when the test comes back
  figures(f, stock) { for (const [k, , u, d, good] of FIGS) { const [v, s] = this.fig[k], x = f[k]; if (x === undefined) { v.parentNode.dataset.wait = 1; continue; } delete v.parentNode.dataset.wait; v.textContent = num(x, d); const q = (stock || paper)[k], df = q === undefined ? 0 : +(x.toFixed(d) - q.toFixed(d)).toFixed(d); s.textContent = df ? sign(df, d) : u; s.dataset.s = df ? (df * good > 0 ? 'good' : 'bad') : ''; s.title = u; } }
}
