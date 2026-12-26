import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { block, read, shipped } from '../tools/precache.mjs'; import { cleanBuild, fromCode, plateText, toCode } from '../js/save.js'; import { PARTS, PRESETS, TUNE, presetBuild } from '../js/data/parts.js';
const at = f => new URL(`../${f}`, import.meta.url);

test('the offline list matches what is shipped (run `npm run precache`)', () => assert.ok(read().includes(block()), 'sw.js is out of date'));
test('nothing is fetched from another site and every local link exists', () => {
  const html = readFileSync(at('index.html'), 'utf8'); for (const [, f] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) { assert.ok(!/^(https?:)?\/\/|^\//.test(f), `${f} is not relative`); assert.ok(existsSync(at(f)), `${f} is missing`); }
  for (const f of shipped().filter(f => /^(js|css)\//.test(f))) { const s = readFileSync(at(f), 'utf8'); for (const [, u] of s.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) { assert.ok(u.startsWith('.'), `${f} imports ${u}`); assert.ok(existsSync(new URL(u, at(f))), `${f} imports missing ${u}`); } assert.ok(!/fetch\(\s*['"`]https?:/.test(s), `${f} fetches from the web`); assert.ok(!/window\.claude/.test(s), `${f} needs a Claude account`); }
  const m = JSON.parse(readFileSync(at('manifest.webmanifest'), 'utf8')); for (const i of m.icons) assert.ok(existsSync(at(i.src)), i.src);
});
test('plates follow the Hong Kong personalised format', () => {
  for (const [a, b] of [['cl7', 'CL7'], ['k20 boi', 'K20 B01'], ['EURO  R', 'EUR0 R'], ['abcdefghij', 'ABCDEFGH'], ['<b>q-1', 'B1'], [' a', 'A'], [null, '']]) assert.equal(plateText(a), b);
});
test('a shared link carries every part, slider and the plate', () => {
  for (const p of PRESETS) { const b = presetBuild(p.id, 'EUR0 R'); b.plateStyle = 'long'; TUNE.forEach(t => { b.tune[t.id] = t.max; }); const c = fromCode(toCode(b)); assert.deepEqual(c.parts, b.parts); assert.equal(c.plate, 'EUR0 R'); assert.equal(c.plateStyle, 'long'); for (const t of TUNE) assert.ok(Math.abs(c.tune[t.id] - t.max) < t.step); }
});
test('damaged or hostile saves fall back to something that drives', () => {
  for (const x of [null, 7, {}, { parts: { ecu: 'nope', paint: '__proto__' }, tune: { camber: 'x' }, plate: '<img src=x>' }, { parts: null, tune: [] }]) { const b = cleanBuild(x); for (const p of PARTS) assert.ok(p.options.some(o => o.id === b.parts[p.id])); for (const t of TUNE) assert.ok(b.tune[t.id] >= t.min && b.tune[t.id] <= t.max); assert.match(b.plate, /^[A-HJ-NPR-Z0-9 ]{1,8}$/); } for (const c of ['', '~~', '%', 'zzzz~zz~%E0%A4~S']) { const b = fromCode(c); assert.ok(b === null || b.plate); }
});
