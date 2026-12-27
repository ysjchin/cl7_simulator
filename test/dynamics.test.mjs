// How the car moves: springs, weight transfer, grip, sliding, and what happens at a wall
import test from 'node:test'; import assert from 'node:assert/strict';
import { Vehicle } from '../js/sim/vehicle.js'; import { G, buildSpec } from '../js/sim/spec.js'; import { stockBuild } from '../js/data/parts.js'; import { Session } from '../js/drive/session.js'; import { motorway } from '../js/world/course.js'; import { nine } from './maps.mjs';

const spec = buildSpec(stockBuild()), DEG = 180 / Math.PI, dt = .001, near = (v, a, b, what) => assert.ok(v >= a && v <= b, `${what}: ${v.toFixed(3)}, expected ${a} to ${b}`);
const car = (kmh, gear = 3) => { const c = new Vehicle(spec); c.reset({ speed: kmh / 3.6, gear, running: true }); return c; }, hold = (c, kmh) => { c.ctl.throttle = Math.min(1, Math.max(0, .12 + (kmh / 3.6 - c.u) * .35)); };

test('steady bend: leans and understeers like a front-wheel-drive saloon, and the outside tyres carry it', () => {
  const at = (steer) => { const c = car(80); for (let t = 0; t < 5; t += dt) { c.ctl.steer = -Math.min(1, t) * steer; hold(c, 80); c.step(dt); } return { ay: c.ay / G, extra: -c.ctl.steer * spec.steer.lock - spec.L * c.r / c.u * DEG, roll: Math.abs(c.phi * DEG), fz: [...c.fz] }; };
  const a = at(.02), b = at(.07), c = at(.3); near((b.extra - a.extra) / (b.ay - a.ay), 1.5, 4, 'understeer, degrees per g'); near((b.roll - a.roll) / (b.ay - a.ay), 3.4, 5, 'roll, degrees per g'); near(c.ay, .82, .90, 'most it can hold, g');
  assert.ok(b.fz[1] > b.fz[0] * 1.5 && b.fz[3] > b.fz[2] * 1.5, 'weight moves to the outside'); near(b.fz.reduce((x, y) => x + y) / (spec.m * G), .98, 1.03, 'total weight on the road');
});
test('stopping: ABS beats locked wheels, the nose dives, then the body settles', () => {
  const stop = abs => { const c = car(100, 0); c.ctl.clutch = 1; c.ctl.brake = 1; let x = 0, dive = 0, lock = 0; for (let t = 0; t < 7 && c.u > .2; t += dt) { if (!abs) c.abs.fill(1); c.step(dt); x += c.u * dt; dive = Math.min(dive, c.th * DEG); if (c.u > 5) lock = Math.max(lock, -c.kap[0]); } for (let t = 0; t < 1.2; t += dt) c.step(dt); return { x, dive, lock, rest: c.th * DEG, c }; };
  const a = stop(true), b = stop(false); near(a.x, 38, 44, 'with ABS, m'); assert.ok(b.x > a.x + 5, `locked ${b.x.toFixed(1)} m, ABS ${a.x.toFixed(1)} m`); assert.ok(b.lock > .95 && a.lock < .6); near(a.dive, -3.2, -1.2, 'dive, degrees'); near(Math.abs(a.rest), 0, .12, 'level again a second later'); assert.ok(b.c.tt[0] > a.c.tt[0] + 20, 'sliding rubber gets hot');
});
test('crests make the car light, dips make it heavy, and a bridge joint is one bump that dies away', () => {
  const over = curve => { const c = car(90, 4); c.road.curve = curve; for (let t = 0; t < 2.5; t += dt) { hold(c, 90); c.step(dt); } return { w: c.fz.reduce((x, y) => x + y) / (spec.m * G), hv: c.hv * 1000 }; };
  const dip = over(1 / 900), crest = over(-1 / 900), want = 25 * 25 / 900 / G; near(dip.w, 1 + want * .8, 1 + want * 1.25, 'weight in a dip'); near(crest.w, 1 - want * 1.25, 1 - want * .8, 'weight over a crest'); assert.ok(dip.hv < -4 && crest.hv > 4, `body ${dip.hv.toFixed(1)} / ${crest.hv.toFixed(1)} mm`);
  const c = car(80, 5); c.road.joint = 36; c.sx = 1; let kick = 0, late = 0; for (let t = 0; t < 1.5; t += dt) { hold(c, 80); const v = c.dhv; c.step(dt); const a = Math.abs(c.dhv - v) / dt, x = c.sx % 36; if (x < 3.6) kick = Math.max(kick, a); if (x > 24) late = Math.max(late, a); } near(kick, .25, 4, 'jolt, m/s²'); assert.ok(late < kick * .25, `still moving ${late.toFixed(2)} after ${kick.toFixed(2)}`);
});
test('handbrake: the tail comes round, and countersteer catches it', () => {
  const slide = catchIt => { const c = car(75, 2); c.ctl.clutch = 1; let most = 0; for (let t = 0; t < 4 && c.u > 3; t += dt) { const b = Math.atan2(c.v, Math.max(1, c.u)); most = Math.max(most, Math.abs(b) * DEG); c.ctl.hand = t > .3 && t < .65 ? 1 : 0; const to = t < .65 ? -.45 : catchIt ? Math.max(-1, Math.min(1, -(b * 1.25 - c.r * .12) * DEG / spec.steer.lock)) : -.45; c.ctl.steer += Math.max(-.004, Math.min(.004, to - c.ctl.steer)); c.step(dt); } return { most, turned: Math.abs(c.yaw) * DEG, c }; };
  const lost = slide(false), saved = slide(true); assert.ok(lost.most > 45, `left alone it spins (${lost.most.toFixed(0)}°)`); assert.ok(saved.most < lost.most * .6 && saved.turned < lost.turned * .5, `caught at ${saved.most.toFixed(0)}°, turned ${saved.turned.toFixed(0)}° against ${lost.turned.toFixed(0)}°`);
});
test('lifting off in a fast bend tucks the nose in without a spin', () => {
  const c = car(100, 4); for (let t = 0; t < 4; t += dt) { c.ctl.steer = -Math.min(1, t * 2) * .12; hold(c, 100); c.step(dt); } const r = c.r; let most = r, slip = 0; c.ctl.throttle = 0; for (let t = 0; t < 2; t += dt) { c.step(dt); most = Math.max(most, c.r); slip = Math.max(slip, Math.abs(Math.atan2(c.v, c.u)) * DEG); } near(most / r, 1.05, 1.45, 'yaw rate'); assert.ok(slip < 9, `body slip ${slip.toFixed(1)}°`);
});
test('a wall stops whichever corner reaches it, never adds speed and is never driven through', () => {
  const world = { ...motorway(nine), traffic: false }, F = 1 / 60, out = [[1, .9, .6], [1, .9, -.6], [1, .62, .87], [1, .62, -.87], [-1, -1, .62], [-1, -1, -.62], [-1, -.72, .87], [-1, -.72, -.87]];
  const crash = (kmh, deg, steer = 'free', throttle = 0, sec = 4) => { const s = new Session({ spec, world, site: 'highway', mode: 'auto', steer }), c = s.car, p = world.road.at(54200, -3, {}); s.reset({ running: true }); c.reset({ x: p.x, z: p.z, yaw: p.yaw - deg / DEG, speed: kmh / 3.6, gear: 3, running: true }); s.hold = null; s.hint = -1; s.locate(); s.laneD = s.line = -5.475; s.input.throttle = throttle; const E = () => c.s.m * (c.u ** 2 + c.v ** 2) + c.s.Izz * c.r ** 2, E0 = E(); let deep = 0, e = 0;
    for (let t = 0; t < sec; t += F) { s.update(F); e = Math.max(e, E() / E0); const o = s.at, nx = -o.tz, nz = o.tx, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), wall = world.edges(o.s, [])[1] + .88; for (const [k, x, y] of out) deep = Math.max(deep, o.d + (k * (k > 0 ? c.s.a : c.s.b) + x) * (-sy * nx - cy * nz) + y * (-cy * nx + sy * nz) - wall); }
    return { s, deep, e, kmh: c.kmh, head: Math.abs(Math.atan2(Math.sin(s.at.yaw - c.yaw), Math.cos(s.at.yaw - c.yaw)) * DEG) }; };
  for (const kmh of [40, 80, 120]) for (const deg of [15, 35, 70]) { const q = crash(kmh, deg); assert.ok(q.s.hits >= 1 && q.deep < .3 && q.e < 1.02, `${kmh} km/h at ${deg}°: ${(q.deep * 100).toFixed(0)} cm into the wall, energy ×${q.e.toFixed(2)}`); if (deg === 15) assert.ok(q.head < 12 && q.kmh > kmh * .5, `a glancing blow straightens the car (${q.head.toFixed(0)}°, ${q.kmh.toFixed(0)} km/h)`); if (deg === 70) assert.ok(q.kmh < kmh * .2, 'nose first it stops'); }
  for (const deg of [60, 88, 170]) { const q = crash(30, deg, 'auto', .4, 14); assert.ok(q.head < 8 && q.kmh > 30, `${deg}°: finds its way back onto the road (${q.head.toFixed(0)}° off, ${q.kmh.toFixed(0)} km/h)`); }
});
