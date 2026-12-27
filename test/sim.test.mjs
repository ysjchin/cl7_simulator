import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR } from '../js/data/car.js';
import { PARTS, PRESETS, stockBuild, presetBuild } from '../js/data/parts.js';
import { buildSpec, dyno, RPM } from '../js/sim/spec.js';
import { Vehicle } from '../js/sim/vehicle.js';
import { AutoClutch, accelTest, autoGear, brakeTest, gripTest, topSpeed } from '../js/sim/driver.js';

const DT = .001;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: got ${a.toFixed(2)}, wanted ${b} ± ${tol}`);
const run = (car, sec, fn) => { for (let t = 0; t < sec; t += DT) { fn?.(t, car); car.step(DT); } };

test('stock engine matches the factory sheet', () => {
  const d = dyno(buildSpec());
  near(d.power.ps, CAR.powerPS, 1, 'peak power'); assert.equal(d.power.rpm, CAR.powerRpm);
  near(d.torque.nm, CAR.torqueNm, 1, 'peak torque'); assert.equal(d.torque.rpm, CAR.torqueRpm);
});

test('stock car lands on published test figures', () => {
  const s = buildSpec(), a = accelTest(Vehicle, s);
  near(a.t100, 7.25, .25, '0-100 km/h');
  near(a.t400, 15.2, .35, '0-400 m');
  near(brakeTest(Vehicle, s).metres, 41.5, 2.5, '100-0 km/h');
  near(gripTest(Vehicle, s), .89, .05, 'skidpad g');
  assert.equal(topSpeed(s), 180);
});

test('engine idles at 800 rpm and revs to the limiter', () => {
  const car = new Vehicle(buildSpec()); car.start(); run(car, 9);
  assert.ok(car.on); near(car.rpm, 800, 60, 'idle');
  let top = 0; run(car, 3, () => { car.ctl.throttle = 1; top = Math.max(top, car.rpm); });
  near(top, 8400, 60, 'limiter');
});

test('dumping the clutch at idle stalls it, easing it out does not', () => {
  const mk = () => { const c = new Vehicle(buildSpec()); c.reset({ running: true }); c.ctl.clutch = 1; run(c, 1); assert.equal(c.shift(1), ''); return c; };
  const bad = mk(); run(bad, 1.5, t => { bad.ctl.clutch = Math.max(0, 1 - t * 10); });
  assert.equal(bad.on, false); assert.equal(bad.events[0].type, 'stall');
  const good = mk(); run(good, 5, t => { good.ctl.throttle = .16; good.ctl.clutch = Math.max(0, .62 - t * .11); });
  assert.ok(good.on, 'still running'); assert.ok(good.kmh > 6, `moving, ${good.kmh.toFixed(1)} km/h`);
});

test('gears need the clutch, reverse needs a standstill', () => {
  const car = new Vehicle(buildSpec()); car.reset({ running: true, speed: 12 });
  assert.equal(car.shift(2), 'clutch');
  car.ctl.clutch = 1; assert.equal(car.shift(-1), 'moving'); assert.equal(car.shift(2), '');
  car.reset({ running: true, speed: 50 }); car.ctl.clutch = 1; assert.equal(car.shift(1), 'speed');
});

test('road speed in gear follows the real ratios', () => {
  const s = buildSpec(), car = new Vehicle(s);
  car.reset({ running: true, speed: 100 / 3.6, gear: 6 }); run(car, .2, () => { car.ctl.throttle = .25; });
  near(car.rpm / car.kmh * 100, 3010, 60, 'rpm at 100 km/h in 6th');
});

test('brakes hold on an 18% hill, letting go rolls back, a proper hill start does not', () => {
  const car = new Vehicle(buildSpec()); car.road.slopeF = .18; car.reset({ running: true }); car.ctl.clutch = 1;
  run(car, 2, () => { car.ctl.brake = .5; }); assert.equal(car.u, 0); assert.equal(car.odo, 0);
  run(car, .6, () => { car.ctl.brake = 0; }); assert.ok(car.u < -.5, 'rolls back');

  car.reset({ running: true }); car.ctl.clutch = 1; car.ctl.hand = 1; car.shift(1);
  let back = 0;
  run(car, 6, t => {
    car.ctl.throttle = .3; car.ctl.clutch = t < 1 ? 1 : Math.max(0, .58 - (t - 1) * .1);
    if (car.ctl.clutch < .38) car.ctl.hand = 0;
    back = Math.min(back, car.u);
  });
  assert.ok(car.on && car.kmh > 5, `away at ${car.kmh.toFixed(1)}`); assert.ok(back > -.12, `rolled back ${back.toFixed(2)} m/s`);
});

test('automatic clutch and box drive away, change up and stop without stalling', () => {
  const car = new Vehicle(buildSpec()), box = new AutoClutch(); car.reset({ running: true, gear: 1 });
  let top = 0;
  const drive = (sec, thr, brk) => run(car, sec, () => {
    const g = autoGear(car, thr, brk, box); if (g) box.request(car, g);
    car.ctl.brake = brk; box.update(car, DT, thr); top = Math.max(top, car.gear);
  });
  drive(9, .6, 0); assert.ok(car.kmh > 60, `${car.kmh.toFixed(0)} km/h`); assert.ok(top >= 3);
  drive(6, 0, .5); assert.ok(car.on, 'engine still running'); assert.ok(car.kmh < 1); assert.equal(car.stalls, 0);
});

test('hard use never produces nonsense', () => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const p of PRESETS) {
    const car = new Vehicle(buildSpec(presetBuild(p.id))); car.reset({ running: true });
    for (let k = 0; k < 150; k++) {
      const c = car.ctl; c.throttle = rnd(); c.brake = rnd() < .3 ? rnd() : 0; c.clutch = rnd() < .5 ? rnd() : 0; c.steer = rnd() * 2 - 1; c.hand = rnd() < .1 ? 1 : 0;
      car.road.slopeF = (rnd() - .5) * .3; car.road.slopeL = (rnd() - .5) * .15; car.road.mu = .5 + rnd() * .5;
      if (rnd() < .4) { const keep = c.clutch; c.clutch = 1; car.shift(Math.floor(rnd() * 8) - 1); c.clutch = keep; }
      if (!car.on) car.start();
      run(car, .1);
      for (const v of [car.x, car.z, car.u, car.v, car.r, car.we, car.heat, car.phi, car.th, ...car.w, ...car.fz]) assert.ok(Number.isFinite(v), p.id);
      assert.ok(Math.abs(car.u) < 95 && car.we * RPM < 13000 && Math.abs(car.phi) < .35, `${p.id}: u ${car.u} rpm ${car.rpm} roll ${car.phi}`);
    }
  }
});

test('every single part builds a sane car', () => {
  for (const p of PARTS) for (const o of p.options) {
    const b = stockBuild(); b.parts[p.id] = o.id; const s = buildSpec(b), d = dyno(s);
    assert.ok(s.mass > 1300 && s.mass < 1430, `${p.id}/${o.id} mass ${s.mass}`);
    assert.ok(d.power.ps > 200 && d.power.ps < 400, `${p.id}/${o.id} ${d.power.ps} PS`);
    assert.ok(s.wf > .56 && s.wf < .66 && s.engine.inertia > .05);
  }
});
