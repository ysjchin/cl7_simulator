import test from 'node:test'; import assert from 'node:assert/strict';
import { Session } from '../js/drive/session.js'; import { nine, twist, twistBack } from './maps.mjs'; import { motorway, hill, JOIN } from '../js/world/course.js'; import { buildSpec } from '../js/sim/spec.js'; import { stockBuild, presetBuild } from '../js/data/parts.js'; import { Coach } from '../js/drive/coach.js';

const spec = buildSpec(stockBuild()), touge = hill(twist), hw = { ...motorway(nine), traffic: false };
const F = 1 / 60;
// a careful robot: full steering help, brakes for the bend that `advice` points at
function run(s, limit = 900, push = 1) { for (let t = 0; t < limit; t += F) { const a = s.advice(), over = s.car.kmh - (a ? a.v * push : 999); s.input.brake = a && a.q > .62 ? Math.min(1, a.q) : 0; s.input.throttle = s.input.brake ? 0 : over > 0 && a.x < 30 ? .1 : .9; s.update(F); const e = s.events.splice(0).find(e => e.type === 'lap'); if (e) return e; } return null; }

for (const [name, world, first] of [['Tsuen Wan to Shek Kong', touge, '川龍'], ['Shek Kong to Tsuen Wan', hill(twistBack), '荃錦坳']]) test(`automatic car drives Route Twisk, ${name}, without touching anything`, () => {
  const s = new Session({ spec, world, site: 'touge', mode: 'auto', steer: 'auto' }); s.reset({ running: true });
  const e = run(s); assert.ok(e, `finished (got to ${s.at.s.toFixed(0)} m)`); assert.equal(e.hits, 0); const v = (world.line.finish - world.line.start) / e.t * 3.6; assert.ok(v > 45 && v < 110, `average ${v.toFixed(0)} km/h`); assert.equal(e.splits.length, 2); assert.equal(world.line.marks[0][1], first); console.log(`    ${e.t.toFixed(1)} s, average ${v.toFixed(0)} km/h, splits ${e.splits.map(x => x.toFixed(1))}`);
  // the barriers at the far end hold
  s.input.throttle = .8; s.input.brake = 0; for (let t = 0; t < 12; t += F) s.update(F); assert.ok(s.at.s < world.ends[1] + .5, `stopped at ${s.at.s.toFixed(1)}`); assert.ok(s.events.some(e => e.type === 'hit' && e.end));
});
test('Route 9: from every place to join, the car holds the road through lanes that come and go', () => {
  for (const from of Object.keys(JOIN)) { const w = { ...motorway(nine, from), traffic: false }, s = new Session({ spec, world: w, site: 'highway', mode: 'auto', steer: 'auto' }); s.reset({ running: true }); const from0 = s.at.s; let off = 0, still = 0;
    for (let t = 0; t < 130; t += F) { const a = s.advice(), lim = w.limAt(s.at.s) + 8; s.input.brake = a.q > .6 ? Math.min(1, a.q) : 0; s.input.throttle = s.input.brake ? 0 : s.car.kmh < lim ? .8 : .12; s.update(F); still = s.line === s.laneD ? still + F : 0; if (still > 2.5) off = Math.max(off, Math.abs(s.at.d - s.line)); }
    assert.equal(s.hits, 0, `${from}: hit something near ${s.at.s.toFixed(0)}`); assert.ok(off < .4, `${from}: ${off.toFixed(2)} m off its line`); const L = w.lanesAt(s.at.s), far = (s.at.s - from0 + nine.road.length) % nine.road.length; assert.ok(far > 1300, `${from}: ${far.toFixed(0)} m`); assert.ok(s.at.d > L[0] - 1.9 && s.at.d < 0); }
});
test('the lap round Route 9 closes, and every part of it has a name, a limit and a way out', () => {
  const w = motorway(nine), R = nine.road, a = R.at(0, 0, {}), b = R.at(R.length - .01, 0, {}); assert.ok(R.length > 70000 && R.length < 71500); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < .1 && Math.abs(a.y - b.y) < .1);
  for (let s = 0; s < R.length; s += 250) { assert.ok(w.nameAt(s)[0].length > 2); assert.ok([50, 70, 80, 100].includes(w.limAt(s)), `limit ${w.limAt(s)} at ${s}`); const q = w.next(s); assert.ok(q[0] >= 0 && q[0] < 9000, `next exit ${q[0]} m from ${s}`); const e = w.edges(s), L = w.lanesAt(s); assert.ok(L[0] > e[0] - .02 && L[L.length - 1] < e[1] + .02, `lanes inside the edges at ${s}`); }
});
test('stopwatch on the expressway agrees with the figures sheet', () => {
  const s = new Session({ spec, world: hw, site: 'highway', mode: 'auto', steer: 'auto' }); s.reset({ running: true }); s.input.throttle = 1; let a, b;
  for (let t = 0; t < 30 && !b; t += F) { s.update(F); for (const e of s.events.splice(0)) { if (e.type === 't100') a = e.t; if (e.type === 't400') b = e; } }
  assert.ok(a > 7 && a < 9.6, `0-100 ${a}`); assert.ok(b.t > 15 && b.t < 17.4, `0-400 ${b?.t}`); console.log(`    0-100 ${a.toFixed(2)} s, 0-400 ${b.t.toFixed(2)} s @ ${b.v.toFixed(0)}`);
  s.input.throttle = 0; s.input.brake = 1; let d; for (let t = 0; t < 12 && !d; t += F) { s.update(F); d = s.events.splice(0).find(e => e.type === 'b100'); } assert.ok(d.d > 36 && d.d < 48, `100-0 ${d?.d}`);
});
test('hitting the rail scrubs speed and turns the car back', () => {
  const s = new Session({ spec, world: touge, site: 'touge', mode: 'auto', steer: 'free' }); s.reset({ running: true }); s.input.throttle = .5; for (let t = 0; t < 26; t += F) s.update(F);
  assert.ok(s.hits > 0); assert.ok(Math.abs(s.at.d) <= 3.5, `d ${s.at.d.toFixed(2)}`); assert.ok(Number.isFinite(s.car.x)); assert.equal(s.dir, 1);
});
test('manual: dropping the clutch stalls it, slipping it gets away', () => {
  const go = drop => { const s = new Session({ spec, world: touge, site: 'touge', mode: 'manual', steer: 'auto' }); s.input.clutch = 1; s.update(F); assert.equal(s.start(), ''); for (let t = 0; t < 2; t += F) s.update(F); assert.equal(s.gear(1), ''); s.input.hand = 0; s.input.throttle = drop ? 0 : .16;
    for (let t = 0; t < 5; t += F) { s.input.clutch = drop ? 0 : Math.max(0, .62 - t * .13); s.update(F); } return s; };
  const a = go(true); assert.ok(a.car.stalls === 1 && !a.car.on); const b = go(false); assert.ok(b.car.on && b.car.kmh > 8, `rolling at ${b.car.kmh.toFixed(0)} km/h`);
  assert.equal(b.gear(2), 'clutch');
});
test('lane changes on the expressway settle in the next lane', () => {
  const s = new Session({ spec, world: hw, site: 'highway', mode: 'auto', steer: 'auto' }); s.reset({ running: true }); s.input.throttle = .5; for (let t = 0; t < 14; t += F) s.update(F);
  s.input.steer = 1; for (let t = 0; t < .5; t += F) s.update(F); s.input.steer = 0; for (let t = 0; t < 6; t += F) s.update(F); const L = s.lanes(); assert.ok(Math.abs(s.at.d - L[1]) < .35, `d ${s.at.d.toFixed(2)}`);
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
  const s = new Session({ spec, world: motorway(nine), site: 'highway', mode: 'auto', steer: 'auto', lamps: 2 }), c = new Coach(s); let n = 0; const say = c.say.bind(c); c.say = (k, t, ...a) => { if (t === '收高燈') n++; say(k, t, ...a); };
  const run = t => { for (let i = 0; i < t * 60; i++) { s.update(F); for (const e of s.events.splice(0)) c.event(e); c.update(F); } }; s.reset({ running: true }); const o = s.others.find(o => o.dir > 0), near = () => { o.s = s.at.s + 60; o.d = s.lanes()[0]; };
  near(); run(1); assert.equal(n, 0, 'dipped beam bothers nobody'); s.el.main(); assert.ok(s.el.high); near(); run(1); assert.equal(n, 1); near(); run(5); assert.equal(n, 1, 'said once');
});

test('a gear in and the clutch up: the starter stays quiet and the coach says why', () => {
  const s = new Session({ spec, world: hw, site: 'highway', mode: 'manual', steer: 'auto' }), c = new Coach(s); s.input.clutch = 1; s.gear(1); assert.equal(s.start(), ''); s.input.clutch = 0; let told = false; for (let i = 0; i < 180; i++) { s.update(F); for (const e of s.events.splice(0)) { c.event(e); if (e.type === 'noclutch') told = true; } } assert.ok(told && !s.car.on && c.msg.title === '著唔到車');
});
