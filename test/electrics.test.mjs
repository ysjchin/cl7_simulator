import test from 'node:test';
import assert from 'node:assert/strict';
import { Electrics, CHECK, FLASH } from '../js/drive/electrics.js';
import { LAMPS, ICON, HUE } from '../js/data/lamps.js';

const car = o => ({ on: false, crank: 0, u: 0, ctl: { steer: 0, hand: 1 }, ...o });
const run = (e, c, sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { fn?.(i / 60); e.update(1 / 60, c); } };
const on = e => Object.keys(e.lit).filter(k => e.lit[k]).sort().join(' ');

test('every warning light on the cluster has a shape, a colour, a name and an explanation', () => {
  for (const l of LAMPS) { assert.ok(ICON[l.id], l.id); assert.ok(HUE[l.hue], l.id); assert.ok(l.name && l.text.length > 8, l.id); }
  const e = new Electrics(), c = car(); e.turnKey(2); run(e, c, .1);
  assert.deepEqual(Object.keys(e.lit).sort(), LAMPS.map(l => l.id).sort(), 'the electrics drive exactly the lights that are drawn');
});

test('key at ON checks the bulbs, starting the engine puts them out one by one', () => {
  const e = new Electrics(), c = car(); run(e, c, 1); assert.equal(on(e), '', 'dark with the key out');
  e.turnKey(1); run(e, c, 1); assert.equal(on(e), '', 'accessories only');
  e.turnKey(2); run(e, c, .7); assert.equal(on(e), 'abs batt belt boot brake door eps fuel key mil oil srs');
  c.on = true; run(e, c, 1.5); assert.equal(on(e), 'abs brake srs', 'engine lights go out once it runs');
  c.ctl.hand = 0; run(e, c, CHECK.abs); assert.equal(on(e), 'srs'); run(e, c, CHECK.srs); assert.equal(on(e), '');
  c.on = false; run(e, c, .1); assert.equal(on(e), 'batt eps mil oil', 'a stall lights them again');
});

test('indicators blink 85 times a minute and cancel after the corner', () => {
  const e = new Electrics(), c = car({ on: true }); assert.equal(e.signal(-1), 'key', 'dead without the key'); e.turnKey(2); run(e, c, 7); e.ev.length = 0;
  assert.equal(e.signal(1), ''); run(e, c, 60 * FLASH / 60 * 10); const ticks = e.ev.filter(x => x === 'tick').length; assert.ok(ticks >= 10 && ticks <= 11, `ten blinks, got ${ticks}`);
  assert.equal(e.lit.left, false); c.ctl.steer = .3; run(e, c, 1); assert.equal(e.turn, 1, 'still on while turning'); c.ctl.steer = 0; run(e, c, .1); assert.equal(e.turn, 0, 'cancelled once the wheel is straight');
  e.signal(-1); c.ctl.steer = .3; run(e, c, 1); c.ctl.steer = 0; run(e, c, .2); assert.equal(e.turn, -1, 'the wrong way does not cancel it'); e.signal(-1); assert.equal(e.turn, 0, 'same way again switches it off');
  e.signal(1); run(e, c, .5); e.settled(); run(e, c, 3); assert.equal(e.turn, 0, 'lane change done');
});

test('hazard lights work without the key and light both sides together', () => {
  const e = new Electrics(), c = car(); e.warn(); let both = 0, one = 0; run(e, c, 3, () => { if (e.out.left && e.out.right) both++; else if (e.out.left || e.out.right) one++; }); assert.ok(both > 60 && !one);
  e.warn(); run(e, c, .1); assert.equal(on(e), '');
});

test('headlamp switch, main beam and fog lamps', () => {
  const e = new Electrics(), c = car({ on: true }); e.turnKey(2); run(e, c, 7); c.ctl.hand = 0;
  assert.equal(e.main(), 'pass'); run(e, c, .1); assert.ok(e.out.high, 'flash to pass'); run(e, c, 1); assert.ok(!e.out.high);
  e.lamps(2); run(e, c, .1); assert.ok(e.out.low && e.lit.small); e.main(); run(e, c, .1); assert.ok(e.out.high && e.lit.high);
  e.lamps(1); run(e, c, .1); assert.deepEqual([e.beam, e.high, e.out.high, e.out.small], [1, false, false, true], 'back one step, main beam off'); e.lamps(); e.lamps(); assert.equal(e.beam, 0, 'the switch goes round');
  e.mist(); run(e, c, .1); assert.ok(e.out.fog && e.out.small, 'fog lamps bring the side lamps'); e.lamps(0); run(e, c, .1); assert.ok(!e.out.fog);
});

test('chimes: belt, open door on the move, lamps left on', () => {
  const chimes = (e, c, s) => { e.ev.length = 0; run(e, c, s); return e.ev.filter(x => x === 'chime').length; };
  const e = new Electrics(), c = car({ on: true }); e.turnKey(2); run(e, c, 7); assert.equal(chimes(e, c, 5), 0);
  e.toggle('belt'); assert.ok(chimes(e, c, 5) >= 5); run(e, c, 3); assert.equal(chimes(e, c, 5), 0, 'gives up while standing'); assert.ok(e.lit.belt); c.u = 6; assert.ok(chimes(e, c, 5) >= 5, 'and starts again on the move');
  e.toggle('belt'); assert.equal(chimes(e, c, 3), 0); e.toggle('door'); assert.ok(e.door && chimes(e, c, 3) >= 3); c.u = 0; run(e, c, .1); assert.equal(chimes(e, c, 3), 0);
  e.lamps(1); e.turnKey(0); c.on = false; run(e, c, 9); assert.ok(chimes(e, c, 3) >= 5, 'lamps left on with the door open');
});

test('gauges follow the key, the needle sweep is a modification', () => {
  const e = new Electrics({ fuel: .5 }), c = car(); run(e, c, 3); assert.ok(e.dial.fuel < .01); e.turnKey(2); run(e, c, 3); assert.ok(Math.abs(e.dial.fuel - .5) < .01); assert.equal(e.dial.sweep, 0);
  c.on = true; run(e, c, 400); assert.ok(Math.abs(e.dial.temp - .5) < .02, 'warm engine sits in the middle');
  const s = new Electrics({ sweep: true }); let top = 0; s.turnKey(2); run(s, car(), 2, () => { top = Math.max(top, s.dial.sweep); }); assert.ok(top > .99); assert.equal(s.dial.sweep, 0); assert.ok(s.prime > e.prime);
});

test('a single light or all of them can be shown on request', () => {
  const e = new Electrics(), c = car({ on: true }); e.turnKey(2); c.ctl.hand = 0; run(e, c, 7); e.show = 'oil'; run(e, c, .1); assert.equal(on(e), 'oil'); assert.ok(!e.out.left);
  e.show = 'all'; run(e, c, .1); assert.equal(on(e).split(' ').length, LAMPS.length); e.show = ''; run(e, c, .1); assert.equal(on(e), '');
});
