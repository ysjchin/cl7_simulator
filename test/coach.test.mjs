// A scripted learner works through every drill with clutch, gas, handbrake and lever, and the coach has to notice.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Session } from '../js/drive/session.js'; import { Coach, DRILLS } from '../js/drive/coach.js'; import { buildSpec, RPM } from '../js/sim/spec.js'; import { stockBuild, presetBuild } from '../js/data/parts.js';
const F = 1 / 60, street = slope => { const r = { straight: true, slope, length: Infinity, locate(x, z, h, o = {}) { return Object.assign(o, { i: 0, s: -z, d: x, x: 0, z, tx: 0, tz: -1, g: r.slope, b: 0, k: 0, y: -z * r.slope, yaw: 0 }); }, at(s, d = 0, o = {}) { return Object.assign(o, { x: d, z: -s, y: s * r.slope, yaw: 0, g: r.slope, k: 0 }); } }; return { road: r, lim: [-2.95, 2.95], lane: -1.85, spawn: { s: 0, d: -1.85 } }; };
function learner(slope = 0, build = stockBuild()) {
  const s = new Session({ spec: buildSpec(build), world: street(slope), mode: 'manual', steer: 'auto' }), done = {}, coach = new Coach(s, done), c = s.car, I = s.input, seen = [];
  const run = (sec, f) => { for (let t = 0; t < sec; t += F) { if (f && f(t) === true) return true; s.update(F); for (const e of s.events.splice(0)) { seen.push(e.type); coach.event(e); } coach.update(F); const l = coach.line(); assert.ok(l && l.text !== undefined, 'always something to show'); } return false; };
  const rev = rpm => { I.throttle = Math.max(0, Math.min(.9, I.throttle + (rpm - c.rpm) * .00006 - (c.we * RPM - (run.last || c.rpm)) * .0004)); run.last = c.rpm; };
  I.clutch = 1; assert.equal(s.start(), ''); run(1.6); assert.ok(c.on, 'engine runs'); return { s, c, I, coach, done, run, rev, seen };
}
const away = (d, rpm, hold = .5) => { const { I, c, run, rev } = d; run(1.4, () => rev(rpm)); run(.6, () => { rev(rpm); I.clutch = Math.max(.44, I.clutch - F * 1.2); }); run(hold, () => rev(rpm)); I.hand = 0; run(2.2, () => { I.throttle = Math.max(I.throttle, .22); I.clutch = Math.max(0, I.clutch - F * (c.locked ? 2 : .22)); }); };

test('finding the bite point with no gas', () => { const d = learner(); d.s.gear(1); d.I.hand = 0; d.run(5, () => { d.I.clutch = Math.max(.52, d.I.clutch - F * .5); }); assert.ok(d.c.on, 'did not stall'); assert.ok(d.done.bite); });
test('pulling away on the flat', () => { const d = learner(); d.s.gear(1); d.I.hand = 0; away(d, 1500); assert.ok(d.c.on && d.c.u > 1.5, `${d.c.kmh.toFixed(1)} km/h, on ${d.c.on}`); assert.ok(d.done.flat, d.coach.last); });
for (const g of [.10, .18]) test(`hill start on ${g * 100}%`, () => { const d = learner(g); d.s.gear(1); d.I.hand = 1; away(d, g > .15 ? 3000 : 2500, .6); assert.ok(d.c.on && d.c.u > 1, `${d.c.kmh.toFixed(1)} km/h, on ${d.c.on}, ${d.coach.last}`); assert.ok(d.done.hill, d.coach.last); });
test('letting the clutch out too fast stalls and says why', () => { const d = learner(); d.s.gear(1); d.I.hand = 0; d.run(.1, () => { d.I.clutch = 0; }); d.run(1.5, () => { d.I.clutch = 0; }); assert.ok(!d.c.on); assert.ok(d.seen.includes('stall')); assert.equal(d.coach.line().title, '死火'); });
test('through VTEC in second, then a rev-matched downshift', () => {
  const d = learner(), { s, c, I } = d; s.gear(1); I.hand = 0; away(d, 1700); d.run(12, () => { I.throttle = 1; return c.rpm > 5200; });
  const shift = g => { I.throttle = 0; d.run(.25, () => { I.clutch = 1; }); assert.equal(s.gear(g), '', `into ${g}`); d.run(.45, () => { I.clutch = Math.max(0, I.clutch - F * 3.4); }); I.clutch = 0; };
  shift(2); d.run(12, () => { I.throttle = 1; return c.rpm > 7900; }); assert.ok(c.vtecOn, 'high cam'); shift(3); assert.ok(d.done.vtec, 'VTEC drill'); shift(4); d.run(20, () => { I.throttle = c.kmh > 62 ? 0 : .3; I.brake = c.kmh > 66 ? .3 : 0; return c.kmh < 62 && c.kmh > 58; }); I.brake = 0;
  I.throttle = 0; d.run(.25, () => { I.clutch = 1; }); assert.equal(s.gear(3), ''); d.run(1.5, () => { I.throttle = c.rpm < c.gearRpm ? .35 : 0; return Math.abs(c.rpm - c.gearRpm) < 120; }); d.run(.4, () => { I.throttle = .1; I.clutch = Math.max(0, I.clutch - F * 4); }); I.clutch = 0; d.run(1.4, () => { I.throttle = .12; }); assert.ok(d.done.match, `match drill, said ${JSON.stringify(d.coach.msg)}`); assert.equal(DRILLS.length, 5);
});
test('the strongest builds can still be launched by hand', () => { for (const id of ['track', 'turbo']) { const d = learner(0, presetBuild(id)); d.s.gear(1); d.I.hand = 0; away(d, 2200); assert.ok(d.c.on && d.c.u > 1.5, `${id}: ${d.c.kmh.toFixed(1)} km/h`); } });
