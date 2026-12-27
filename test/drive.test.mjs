import test from 'node:test'; import assert from 'node:assert/strict';
import { Session } from '../js/drive/session.js'; import { makeRoad } from '../js/world/sites.js'; import { buildSpec } from '../js/sim/spec.js'; import { stockBuild, presetBuild } from '../js/data/parts.js'; import { Coach } from '../js/drive/coach.js';

const spec = buildSpec(stockBuild()), touge = { road: makeRoad('touge'), lim: 3.62, lane: -1.85, spawn: { s: -14, d: -1.85 } }, hw = { road: makeRoad('highway'), lim: [-7.1, 6.2], lanes: [-3.125, .525, 4.175], lane: .525, spawn: { s: 237, d: .525 } };
const F = 1 / 60;
// a careful robot: full steering help, brakes for the bend that `advice` points at
function lap(s, limit = 400, push = 1) { for (let t = 0; t < limit; t += F) { const a = s.advice(), over = s.car.kmh - (a ? a.v * push : 999); s.input.brake = a && a.q > .62 ? Math.min(1, a.q) : 0; s.input.throttle = s.input.brake ? 0 : over > 0 && a.x < 30 ? .1 : .9; s.update(F); const e = s.events.splice(0).find(e => e.type === 'lap'); if (e) return e; } return null; }

test('automatic car laps the mountain road without touching the rail', () => {
  const s = new Session({ spec, world: touge, site: 'touge', mode: 'auto', steer: 'auto' }); s.reset({ running: true });
  const e = lap(s); assert.ok(e, 'finished a lap'); assert.equal(e.hits, 0); assert.ok(e.t > 95 && e.t < 220, `lap ${e.t.toFixed(1)} s`); assert.equal(e.splits.length, 2); console.log(`    lap ${e.t.toFixed(1)} s, splits ${e.splits.map(x => x.toFixed(1))}`);
});
test('stopwatch on the expressway agrees with the figures sheet', () => {
  const s = new Session({ spec, world: hw, site: 'highway', mode: 'auto', steer: 'auto' }); s.reset({ running: true }); s.input.throttle = 1; let a, b;
  for (let t = 0; t < 30 && !b; t += F) { s.update(F); for (const e of s.events.splice(0)) { if (e.type === 't100') a = e.t; if (e.type === 't400') b = e; } }
  assert.ok(a > 7 && a < 9.6, `0-100 ${a}`); assert.ok(b.t > 15 && b.t < 17.4, `0-400 ${b?.t}`); console.log(`    0-100 ${a.toFixed(2)} s, 0-400 ${b.t.toFixed(2)} s @ ${b.v.toFixed(0)}`);
  s.input.throttle = 0; s.input.brake = 1; let d; for (let t = 0; t < 12 && !d; t += F) { s.update(F); d = s.events.splice(0).find(e => e.type === 'b100'); } assert.ok(d.d > 36 && d.d < 48, `100-0 ${d?.d}`);
});
test('hitting the rail scrubs speed and turns the car back', () => {
  const s = new Session({ spec, world: touge, site: 'touge', mode: 'auto', steer: 'free' }); s.reset({ running: true }); s.input.throttle = .6; for (let t = 0; t < 14; t += F) s.update(F);
  assert.ok(s.hits > 0); assert.ok(Math.abs(s.at.d) <= 3.7); assert.ok(Number.isFinite(s.car.x)); assert.equal(s.dir, 1);
});
test('manual: dropping the clutch stalls it, slipping it gets away', () => {
  const go = drop => { const s = new Session({ spec, world: touge, site: 'touge', mode: 'manual', steer: 'auto' }); s.input.clutch = 1; s.update(F); assert.equal(s.start(), ''); for (let t = 0; t < 2; t += F) s.update(F); assert.equal(s.gear(1), ''); s.input.hand = 0; s.input.throttle = drop ? 0 : .16;
    for (let t = 0; t < 5; t += F) { s.input.clutch = drop ? 0 : Math.max(0, .62 - t * .13); s.update(F); } return s; };
  const a = go(true); assert.ok(a.car.stalls === 1 && !a.car.on); const b = go(false); assert.ok(b.car.on && b.car.kmh > 8, `rolling at ${b.car.kmh.toFixed(0)} km/h`);
  assert.equal(b.gear(2), 'clutch');
});
test('lane changes on the expressway settle in the next lane', () => {
  const s = new Session({ spec, world: hw, site: 'highway', mode: 'auto', steer: 'auto' }); s.reset({ running: true }); s.input.throttle = .5; for (let t = 0; t < 14; t += F) s.update(F);
  s.input.steer = 1; for (let t = 0; t < .5; t += F) s.update(F); s.input.steer = 0; for (let t = 0; t < 6; t += F) s.update(F); assert.ok(Math.abs(s.at.d - 4.175) < .35, `d ${s.at.d.toFixed(2)}`);
});

test('one press turns the key, waits for the warning lights, then cranks; after a stall it cranks at once', () => {
  const s = new Session({ spec, world: touge, site: 'touge', mode: 'manual' }), run = t => { for (let i = 0; i < t * 60; i++) s.update(F); }, seen = () => s.events.splice(0).filter(e => e.type === 'switch').map(e => e.k);
  assert.equal(s.el.key, 0); s.input.clutch = 1; assert.equal(s.start(), ''); run(.3); assert.ok(!s.car.on && s.car.crank <= 0 && s.el.lit.oil && s.el.lit.batt, 'key at ON, engine still'); assert.ok(seen().includes('key'));
  run(1.6); assert.ok(s.car.on); run(1); assert.ok(!s.el.lit.oil && s.el.lit.srs); s.gear(1); s.input.clutch = 0; run(1); assert.equal(s.car.on, false, 'stalled'); assert.ok(s.el.lit.oil);
  assert.equal(s.start(), 'clutch', 'in gear with the clutch up'); s.input.clutch = 1; run(.1); assert.equal(s.start(), ''); run(.1); assert.ok(s.car.crank > 0, 'no wait the second time'); run(1); assert.ok(s.car.on);
  s.start(); run(.2); assert.ok(!s.car.on && s.el.key === 0, 'same button switches it off');
});

test('changing lane: indicator first, and it cancels when the car is across', () => {
  const s = new Session({ spec, world: hw, site: 'highway', mode: 'auto', steer: 'auto' }), run = t => { for (let i = 0; i < t * 60; i++) s.update(F); };
  s.reset({ running: true }); s.input.throttle = .6; run(9); assert.ok(s.car.kmh > 50); s.events.length = 0;
  const d0 = s.laneD; s.shiftLane(-1); if (s.laneD === d0) s.shiftLane(1); assert.ok(s.events.some(e => e.type === 'nosignal'), 'told off for not signalling'); run(6); assert.ok(Math.abs(s.at.d - s.laneD) < .5);
  const back = Math.sign(d0 - s.laneD) * s.dir; s.events.length = 0; assert.equal(s.el.signal(back), ''); s.shiftLane(back); assert.ok(!s.events.some(e => e.type === 'nosignal')); run(1); assert.equal(s.el.turn, back); run(8); assert.equal(s.el.turn, 0, 'cancelled by itself');
});

test('main beam: a word when somebody is in front, not every second, and none on dipped', () => {
  const s = new Session({ spec, world: { ...hw, traffic: true, twoWay: { from: 8.3, lanes: [11, 14.7, 18.3] } }, site: 'highway', mode: 'auto', steer: 'auto', lamps: 2 }), c = new Coach(s); let n = 0; const say = c.say.bind(c); c.say = (k, t, ...a) => { if (t === '收高燈') n++; say(k, t, ...a); };
  const run = t => { for (let i = 0; i < t * 60; i++) { s.update(F); for (const e of s.events.splice(0)) c.event(e); c.update(F); } }; s.reset({ running: true }); const o = s.others.find(o => o.dir > 0), near = () => { o.s = s.at.s + 60; o.d = s.world.lanes[0]; };
  near(); run(1); assert.equal(n, 0, 'dipped beam bothers nobody'); s.el.main(); assert.ok(s.el.high); near(); run(1); assert.equal(n, 1); near(); run(5); assert.equal(n, 1, 'said once');
});

test('a gear in and the clutch up: the starter stays quiet and the coach says why', () => {
  const s = new Session({ spec, world: hw, site: 'highway', mode: 'manual', steer: 'auto' }), c = new Coach(s); s.input.clutch = 1; s.gear(1); assert.equal(s.start(), ''); s.input.clutch = 0; let told = false; for (let i = 0; i < 180; i++) { s.update(F); for (const e of s.events.splice(0)) { c.event(e); if (e.type === 'noclutch') told = true; } } assert.ok(told && !s.car.on && c.msg.title === '著唔到車');
});
