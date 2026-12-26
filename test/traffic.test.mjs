import test from 'node:test'; import assert from 'node:assert/strict';
import { Session } from '../js/drive/session.js'; import { buildSpec } from '../js/sim/spec.js'; import { stockBuild } from '../js/data/parts.js'; import { makeRoad } from '../js/world/sites.js'; import { Traffic } from '../js/drive/traffic.js';
const world = () => ({ road: makeRoad('highway'), lim: [-7.1, 6.2], lanes: [-3.125, .525, 4.175], lane: .525, spawn: { s: 237, d: .525 }, traffic: true, twoWay: { lanes: [11, 14.7, 18.3] } });

test('traffic keeps moving and never overlaps, whatever speed the player holds', () => {
  for (const u of [0, 15, 24, 45]) { const w = world(), T = new Traffic(w), me = { s: 237, d: .525, u, len: 4.665, wid: 1.76 }; T.reset(me.s, me.d); let v = 0, n = 0;
    for (let t = 0; t < 150; t += 1 / 30) { me.s += u / 30; T.step(1 / 30, me); for (const a of T.cars) { assert.ok(a.u >= 0 && a.u < 32); if (a.dir > 0) { v += a.u; n++; } for (const b of T.cars) if (a.id < b.id && a.dir === b.dir && Math.abs(a.d - b.d) < (a.wid + b.wid) / 2 - .1) assert.ok(Math.abs(T.gap(a.s, b.s)) > (a.len + b.len) / 2 - .3, `${a.kind}/${b.kind} overlap at u=${u} t=${t.toFixed(1)}`); } }
    assert.ok(v / n > 17, `average ${(v / n * 3.6).toFixed(0)} km/h with the player at ${u * 3.6}`); }
});
test('running into the car in front costs speed and is reported', () => {
  const s = new Session({ spec: buildSpec(stockBuild()), world: world(), site: 'highway', mode: 'auto' }), c = s.car; s.traffic.cars = s.traffic.cars.slice(0, 1); const q = s.traffic.cars[0]; Object.assign(q, { kind: 'saloon', len: 4.6, wid: 1.78, m: 1500, s: s.at.s + 9, d: .525, lane: 1, u: 5, want: 5 });
  c.reset({ x: c.x, z: c.z, yaw: c.yaw, speed: 20, gear: 2, running: true }); let hit; for (let t = 0; t < 1.5 && !hit; t += 1 / 60) { s.update(1 / 60); hit = s.events.splice(0).find(e => e.type === 'crash'); }
  assert.ok(hit && hit.ahead && hit.hard > 8, 'crash reported'); assert.ok(c.u < 15 && c.u > 5, `player slowed to ${c.u.toFixed(1)}`); assert.ok(q.u > 9, `other car pushed to ${q.u.toFixed(1)}`);
});
test('a parked car cannot be driven through', () => {
  const road = { straight: true, slope: 0, length: Infinity, locate(x, z, h, o = {}) { return Object.assign(o, { i: 0, s: -z, d: x, x: 0, z, tx: 0, tz: -1, g: 0, b: 0, k: 0, y: 0, yaw: 0 }); }, at(s, d = 0, o = {}) { return Object.assign(o, { x: d, z: -s, y: 0, yaw: 0, g: 0, k: 0 }); } };
  const s = new Session({ spec: buildSpec(stockBuild()), world: { road, lim: [-2.95, 2.95], lane: 2.4, spawn: { s: 0, d: 2.4 }, parked: { period: 60, list: [{ s: 20, d: 2.65, len: 4.7, wid: 1.74 }] } }, mode: 'auto' }), c = s.car; s.world.lane = 2.4;
  c.reset({ x: 2.4, z: 0, yaw: 0, speed: 8, gear: 1, running: true }); for (let t = 0; t < 4; t += 1 / 60) { s.input.throttle = .4; s.update(1 / 60); } assert.ok(-c.z < 20 - 4.6, `stopped at ${(-c.z).toFixed(2)} m`); assert.ok(s.hits >= 1);
});
