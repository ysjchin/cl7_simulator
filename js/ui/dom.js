// Tiny DOM helpers.
import { ICON } from '../data/lamps.js';

export function h(tag, props = {}, ...kids) {
  const e = tag === 'svg' || tag.startsWith('svg:') ? document.createElementNS('http://www.w3.org/2000/svg', tag.replace('svg:', '')) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.setAttribute('class', v); else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b); else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e;
}
// a warning-light symbol that takes the colour of the text around it
export const symbol = id => { const i = ICON[id]; return h('svg', { class: 'sym', viewBox: '0 0 24 24', 'aria-hidden': 'true', html: `${i.s ? `<path class="s" d="${i.s}"/>` : ''}${i.f ? `<path class="f" d="${i.f}"/>` : ''}${i.t ? `<text x="12" y="14.300">${i.t}</text>` : ''}` }); };
// an ordinary button. It waits for the finger to lift, so a list can be scrolled by its buttons, and iOS
// only counts a finished tap as permission for sound, sharing and motion
export function tap(el, fn) { el.addEventListener('click', fn); return el; }
// a control used while driving: fires on touch, because phones drop "click" while another finger is down
export function press(el, fn) {
  el.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); el.classList.add('down'); fn(e); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => el.classList.remove('down'));
  el.addEventListener('click', e => { if (e.detail === 0) fn(e); }); return el;
}
export const num = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const time = t => { const m = Math.floor(t / 60), s = t - m * 60; return m ? `${m}:${s.toFixed(2).padStart(5, '0')}` : s.toFixed(2); };
export function fitCanvas(c, max = 3) { const d = Math.min(devicePixelRatio || 1, max), w = Math.round(c.clientWidth * d), h2 = Math.round(c.clientHeight * d); if (w && (c.width !== w || c.height !== h2)) { c.width = w; c.height = h2; c.dirty = true; } return d; }
// iOS has no vibration API; toggling a hidden switch gives the same light tick
let sw = null;
export function tick() { try { if (navigator.vibrate) { navigator.vibrate(12); return; } if (!sw) { sw = h('label', { class: 'hap', 'aria-hidden': 'true' }, h('input', { type: 'checkbox', switch: true, tabindex: -1 })); document.body.append(sw); } sw.click(); } catch { /* no haptics */ } }
