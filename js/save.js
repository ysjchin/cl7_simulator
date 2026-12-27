// Everything is kept on this phone only: three job sheets, settings and best times.
import { PARTS, TUNE, PRESETS, stockBuild, presetBuild } from './data/parts.js';

const KEY = 'cl7.v1';
export const SHEETS = [{ id: 'white', name: '白單' }, { id: 'yellow', name: '黃單' }, { id: 'pink', name: '紅單' }];
export const DEFAULTS = {
  mode: 'manual', site: 'lane', slope: 0, view: 'cabin', shift: 'both', dir: 'right', lever: 'right', pedals: 'spring', steerBy: 'auto', sense: 1, quality: 'auto', sound: true, vol: .8, chime: true, night: false, trace: true, coach: true, traffic: true, line: true, from: 'tolo', back: false,
};
// Hong Kong personalised marks: up to eight characters counting blanks, no doubled blank, I and O read as 1 and 0, no Q
export function plateText(v) { return String(v || '').toUpperCase().replace(/I/g, '1').replace(/O/g, '0').replace(/[^A-Z0-9 ]|Q/g, '').replace(/ {2,}/g, ' ').replace(/^ /, '').slice(0, 8); }

// anything read back from storage or a link goes through here
export function cleanBuild(b) {
  const out = stockBuild(); if (!b || typeof b !== 'object') return out;
  for (const p of PARTS) if (p.options.some(o => o.id === b.parts?.[p.id])) out.parts[p.id] = b.parts[p.id];
  for (const t of TUNE) { const v = Number(b.tune?.[t.id]); if (Number.isFinite(v)) out.tune[t.id] = Math.min(t.max, Math.max(t.min, v)); }
  out.plate = plateText(b.plate).trim() || 'CL 7'; out.plateStyle = b.plateStyle === 'long' ? 'long' : 'square'; return out;
}
function cleanSet(s) { const o = { ...DEFAULTS }; for (const k in o) if (s && typeof s[k] === typeof o[k]) o[k] = s[k]; return o; }

export function load() {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode or damaged data */ }
  const first = !d, kit = presetBuild('kit'); return { first, sheet: SHEETS.some(s => s.id === d?.sheet) ? d.sheet : 'white', builds: Object.fromEntries(SHEETS.map((s, i) => [s.id, d?.builds?.[s.id] ? cleanBuild(d.builds[s.id]) : i === 0 ? cleanBuild(kit) : i === 1 ? cleanBuild(stockBuild()) : cleanBuild(presetBuild('touge'))])), set: cleanSet(d?.set), best: d?.best && typeof d.best === 'object' ? d.best : {}, done: d?.done && typeof d.done === 'object' ? d.done : {}, seen: d?.seen || {}, odo: Number.isFinite(d?.odo) && d.odo >= 0 ? d.odo : 0 };
}
let timer = 0;
export function save(st) { clearTimeout(timer); timer = setTimeout(() => flush(st), 250); }
export function flush(st) { try { const { sheet, builds, set, best, done, seen, odo } = st; localStorage.setItem(KEY, JSON.stringify({ sheet, builds, set, best, done, seen, odo })); return true; } catch { return false; } }

// ---- a build as a short link: one digit per part, then the sliders and the plate ------------------
export function toCode(b) { return [PARTS.map(p => p.options.findIndex(o => o.id === b.parts[p.id]).toString(36)).join(''), TUNE.map(t => Math.round((b.tune[t.id] - t.min) / t.step).toString(36)).join('.'), encodeURIComponent(b.plate), b.plateStyle === 'long' ? 'L' : 'S'].join('~'); }
export function fromCode(c) { try { const [a, t, p, s] = c.split('~'), b = stockBuild(); PARTS.forEach((q, i) => { const o = q.options[parseInt(a[i], 36)]; if (o) b.parts[q.id] = o.id; }); t.split('.').forEach((v, i) => { const q = TUNE[i], n = parseInt(v, 36); if (q && Number.isFinite(n)) b.tune[q.id] = q.min + n * q.step; }); b.plate = decodeURIComponent(p); b.plateStyle = s === 'L' ? 'long' : 'square'; return cleanBuild(b); } catch { return null; } }
export const presetOf = b => PRESETS.find(p => { const q = presetBuild(p.id); return PARTS.every(x => ['paint'].includes(x.id) || q.parts[x.id] === b.parts[x.id]); })?.id || '';
