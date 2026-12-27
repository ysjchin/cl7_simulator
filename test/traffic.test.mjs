import test from 'node:test'; import assert from 'node:assert/strict';
import { Session } from '../js/drive/session.js'; import { buildSpec } from '../js/sim/spec.js'; import { stockBuild } from '../js/data/parts.js'; import { nine } from './maps.mjs'; import { motorway, JOIN } from '../js/world/course.js'; import { Traffic } from '../js/drive/traffic.js';
const world = () => motorway(nine);

test('traffic on Route 9 keeps moving, keeps to the lanes there are, and never overlaps', () => {
  for (const [from, u] of [['tolo', 0], ['tolo', 32], ['tunnel', 0], ['tunnel', 18], ['town', 12], ['shatin', 24], ['tsuenwan', 18], ['fanling', 27], ['santin', 45]]) { const w = motorway(nine, from), T = new Traffic(w), me = { s: w.spawn.s, d: w.spawn.d, u, len: 4.665, wid: 1.76 }; T.reset(me.s); let v = 0, n = 0;
    for (let t = 0; t < 120; t += 1 / 30) { me.s += u / 30; T.step(1 / 30, me); for (const a of T.cars) { assert.ok(a.u >= 0 && a.u < 36); if (a.dir > 0) { v += a.u; n++; } const wide = a.dir > 0 ? nine.e(a.s) : nine.oe(a.s); assert.ok(a.x > .8 && a.x + a.wid / 2 < wide + 1.2, `${a.kind} ${(a.x + a.wid / 2 - wide).toFixed(1)} m past the edge at ${a.s.toFixed(0)}`); for (const b of T.cars) if (a.id < b.id && a.dir === b.dir && Math.abs(a.d - b.d) < (a.wid + b.wid) / 2 - .1) assert.ok(Math.abs(T.gap(a.s, b.s)) > (a.len + b.len) / 2 - .3, `${a.kind}/${b.kind} overlap from ${from} at u=${u} t=${t.toFixed(1)}`); } }
    assert.ok(v / n > 9, `average ${(v / n * 3.6).toFixed(0)} km/h from ${from} with the player at ${u * 3.6}`); }
});
test('leaving the hard shoulder waits for a gap and signals', () => {
  assert.ok(JOIN.tolo); const s = new Session({ spec: buildSpec(stockBuild()), world: world(), site: 'highway', mode: 'auto' }), F = 1 / 60; s.reset({ running: true }); const L = s.lanes(), q = s.others[0]; assert.ok(s.at.d < L[0] - 1.5, 'starts on the shoulder'); s.traffic.cars = s.others = [q];
  let lit = false, in0 = -99; for (let t = 0; t < 16; t += F) { if (t < 7) { Object.assign(q, { s: s.at.s - 30, lane: s.lanes().length - 1, dir: 1, u: 27, out: 9 }); s.traffic.put(q, q.lane); } else if (t < 7.1) q.s = s.at.s - 230; s.input.throttle = t < 7 ? .25 : .8; s.update(F); lit ||= s.el.turn > 0; if (t < 7) in0 = Math.max(in0, s.at.d); }
  assert.ok(lit, 'signalled'); assert.ok(in0 < L[0] - 1.2, 'stayed out while a car was coming'); assert.ok(Math.abs(s.at.d - s.lanes()[0]) < .5, `then moved in: ${s.at.d.toFixed(2)}`); assert.equal(s.hits, 0);
});
test('running into the car in front costs speed and is reported', () => {
  const s = new Session({ spec: buildSpec(stockBuild()), world: world(), site: 'highway', mode: 'auto' }), c = s.car; s.traffic.cars = s.traffic.cars.slice(0, 1); const q = s.traffic.cars[0]; Object.assign(q, { kind: 'saloon', len: 4.6, wid: 1.78, m: 1500, u: 5, want: 5 }); const L = s.lanes(), at = s.world.road.at(s.at.s, L[1], {}); q.s = s.at.s + 9; s.traffic.put(q, L.length - 2); s.laneD = s.line = L[1]; s.hold = null;
  c.reset({ x: at.x, z: at.z, yaw: at.yaw, speed: 20, gear: 2, running: true }); let hit; for (let t = 0; t < 1.5 && !hit; t += 1 / 60) { s.update(1 / 60); hit = s.events.splice(0).find(e => e.type === 'crash'); }
  assert.ok(hit && hit.ahead && hit.hard > 8, 'crash reported'); assert.ok(c.u < 15 && c.u > 5, `player slowed to ${c.u.toFixed(1)}`); assert.ok(q.u > 9, `other car pushed to ${q.u.toFixed(1)}`);
});
test('a parked car cannot be driven through', () => {
  const road = { straight: true, slope: 0, length: Infinity, locate(x, z, h, o = {}) { return Object.assign(o, { i: 0, s: -z, d: x, x: 0, z, tx: 0, tz: -1, g: 0, b: 0, k: 0, y: 0, yaw: 0 }); }, at(s, d = 0, o = {}) { return Object.assign(o, { x: d, z: -s, y: 0, yaw: 0, g: 0, k: 0 }); } };
  const s = new Session({ spec: buildSpec(stockBuild()), world: { road, lim: [-2.95, 2.95], lane: 2.4, spawn: { s: 0, d: 2.4 }, parked: { period: 60, list: [{ s: 20, d: 2.65, len: 4.7, wid: 1.74 }] } }, mode: 'auto' }), c = s.car; s.world.lane = 2.4;
  c.reset({ x: 2.4, z: 0, yaw: 0, speed: 8, gear: 1, running: true }); for (let t = 0; t < 4; t += 1 / 60) { s.input.throttle = .4; s.update(1 / 60); } assert.ok(-c.z < 20 - 4.6, `stopped at ${(-c.z).toFixed(2)} m`); assert.ok(s.hits >= 1);
});
