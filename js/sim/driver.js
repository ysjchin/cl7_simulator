// Feet and hands for the modes where the player does not do everything:
// automatic clutch with paddle shifts, full automatic, and the test driver that
// produces the figures on the dyno sheet.
import { G, RPM, clamp, wotTorque } from './spec.js';

export class AutoClutch {
  constructor() { this.reset(); }
  reset() { this.phase = 0; this.t = 0; this.target = 0; this.pedal = 1; this.blip = 0; this.cutThrottle = false; this.lastShift = 9; }
  get busy() { return this.phase > 0; }

  request(car, g) {
    const top = car.s.gears.length;
    if (this.phase || g < -1 || g > top || g === car.gear) return false;
    if (g > 0 && car.u > 2 && car.u / car.s.tyre.R * car.ratio(g) * RPM > car.s.engine.safeRpm + 200) return false;
    if (g < 0 && Math.abs(car.u) > .7) return false;
    this.phase = 1; this.t = 0; this.target = g; return true;
  }

  // reads the player's pedals, writes the car's clutch and throttle
  update(car, dt, throttle) {
    const s = car.s, C = s.clutch, c = car.ctl; let thr = throttle;
    this.lastShift += dt; this.cutThrottle = false;
    const pedalFor = tq => tq <= 0 ? C.free : C.free - Math.pow(clamp(tq / C.cap, 0, 1), 1 / C.pow) * (C.free - C.full);

    if (this.phase) {
      this.t += dt;
      const T = s.shiftTime, k = this.t / T;
      if (this.phase === 1) {                              // clutch down, lift
        this.pedal = Math.min(1, this.pedal + dt / (T * .16)); thr = 0; this.cutThrottle = true;
        if (k > .42 && this.pedal > .98) { car.ctl.clutch = 1; const why = car.shift(this.target); this.phase = why ? 0 : 2; this.t = T * .42; }
      } else {                                             // match revs, clutch up
        const want = Math.abs(car.u / s.tyre.R * car.ratio()) * RPM, rpm = car.rpm;
        thr = want > rpm + 120 ? clamp((want - rpm) / 900, .15, 1) : throttle * clamp((k - .75) / .25, 0, 1);
        const speed = Math.abs(rpm - want) < 350 || k > 1.5 ? .22 : .7;
        if (car.gear === 0) this.phase = 0;
        else if (want < 1100) this.phase = 0;              // rolling start: hand over to the launch logic
        else { this.pedal = Math.max(0, this.pedal - dt / (T * speed)); if (this.pedal <= 0) { this.phase = 0; this.lastShift = 0; } }
      }
    } else if (car.gear === 0 || !car.on) {
      this.pedal = 1;
    } else {
      const dir = car.gear < 0 ? -1 : 1, want = car.u * dir / s.tyre.R * Math.abs(car.ratio()) * RPM, rpm = car.rpm;
      const locked = car.locked && want > 1050;
      if (locked) this.pedal = Math.max(0, this.pedal - dt * 6);
      else if (want < 1000 && throttle < .03) this.pedal = Math.min(1, this.pedal + dt * 8);
      else {                                               // feed it in: hold a launch rpm, let the clutch take the rest
        const hold = 1250 + 2600 * Math.pow(throttle, 1.3);
        const tq = Math.max(0, car.te + (rpm - Math.max(hold, want < hold ? hold : want)) * .16 + 14);
        const p = clamp(pedalFor(tq), C.full, 1);
        this.pedal += clamp(p - this.pedal, -dt * 7, dt * 7);
        if (want > hold * .96) this.pedal = Math.max(0, this.pedal - dt * 3);
      }
    }
    c.clutch = this.pedal; c.throttle = thr;
  }
}

// Which gear an automatic would pick
export function autoGear(car, throttle, brake, box) {
  if (box.busy || box.lastShift < .55 || car.gear < 1 || car.ctl.hand > .5) return 0;
  const E = car.s.engine, rpm = car.rpm, up = 2700 + (E.limiter - 2900) * Math.pow(throttle, 1.15);
  if (rpm > up && car.gear < car.s.gears.length && !car.spinning) return car.gear + 1;
  if (car.gear > 1) {
    const next = car.rpm * car.s.gears[car.gear - 2] / car.s.gears[car.gear - 1];
    const down = brake > .3 ? E.limiter * .62 : 1500 + 2900 * Math.pow(throttle, 1.6);
    if (rpm < down && next < E.limiter * (throttle > .75 ? .86 : .78)) return car.gear - 1;
  }
  return 0;
}

// ---- figures for the dyno sheet ----------------------------------------------
const DT = .001;

// Standing start, flat out. Returns times to 100 km/h, 400 m and the speed there.
// The clock starts once the car has rolled 30 cm, the usual test-strip convention.
export const ROLLOUT = .3;
export function accelTest(Vehicle, spec, { until = 400 } = {}) {
  const car = new Vehicle(spec); car.reset({ running: true, gear: 1 });
  const box = new AutoClutch(), E = spec.engine, C = spec.clutch;
  const out = { t100: null, t400: null, v400: null, t60: null, trace: [] };
  const go = clamp(5200 * Math.sqrt(spec.tyre.mu), 4200, 6200), shiftAt = E.limiter - 40;
  let t = 0, thr = 1, pedal = 1, away = false, rolled = false; car.we = go / RPM;
  while (t < 40) {
    const slip = Math.max(car.kap[0], car.kap[1]), over = car.slip[0] > car.slip[1] ? car.slip[0] : car.slip[1];
    if (!away) {
      // slip the clutch so the front tyres sit just under their peak, rpm held on the throttle
      const grip = spec.tyre.mu * (car.fz[0] + car.fz[1]) * spec.tyre.R / (car.ratio() * spec.eta);
      const p = C.free - Math.pow(clamp(grip * (over > 1 ? .8 : .97) / C.cap, 0, 1), 1 / C.pow) * (C.free - C.full);
      pedal += clamp(p - pedal, -DT * 9, DT * 9);
      car.ctl.clutch = pedal; car.ctl.throttle = clamp(.55 + (go - car.rpm) / 900, 0, 1);
      if (car.gearRpm > go * .97) { away = true; box.pedal = pedal; box.lastShift = 9; }
    } else {
      thr = clamp(thr + (over > 1.02 ? -7 : 6) * DT, .35, 1);         // a good right foot
      if (car.rpm > shiftAt && !box.busy && car.gear < spec.gears.length) box.request(car, car.gear + 1);
      box.update(car, DT, thr);
    }
    car.step(DT); t += DT;
    if (!rolled && car.odo > ROLLOUT) { rolled = true; t = 0; }
    if (out.trace.length < t * 10) out.trace.push([t, car.kmh]);
    if (out.t60 === null && car.kmh >= 60) out.t60 = t;
    if (out.t100 === null && car.kmh >= 100) out.t100 = t;
    if (car.odo >= until + ROLLOUT) { out.t400 = t; out.v400 = car.kmh; break; }
  }
  return out;
}

// Threshold stop from 100 km/h with ABS, metres
export function brakeTest(Vehicle, spec, from = 100) {
  const car = new Vehicle(spec); car.reset({ running: true, speed: from / 3.6 });
  car.ctl.clutch = 1; let t = 0;
  while (car.u > .3 && t < 12) { car.ctl.brake = Math.min(1, t / .15); car.step(DT); t += DT; }
  return { metres: car.odo, seconds: t };
}

// Steady cornering on a 60 m radius, returns g
export function gripTest(Vehicle, spec, radius = 60) {
  const car = new Vehicle(spec); let best = 0, v = 14;
  car.reset({ running: true, speed: v, gear: 0 }); car.ctl.clutch = 1;
  for (let t = 0; t < 26; t += DT) {
    v += .5 * DT; car.u = v;                                           // towed round, speed creeping up
    const need = car.u / radius, err = need + car.r;                   // turning right: r is negative
    const ff = Math.atan(spec.L / radius) / (spec.steer.lock * Math.PI / 180);
    car.ctl.steer = clamp(ff + err * 2.2 + (this_i += err * DT * 3), 0, .8);
    car.step(DT);
    const g = Math.abs(car.ay) / G; best += (Math.max(best, g) - best) * .01;
    if (v / radius * .93 > -car.r && t > 3 && g > .5) break;
  }
  this_i = 0; return best;
}
let this_i = 0;

// Flat-out speed, from the balance of thrust and drag in every gear
export function topSpeed(spec) {
  const E = spec.engine, R = spec.tyre.R, m = spec.m; let best = 0;
  for (const g of spec.gears) for (let v = 20; v < 100; v += .1) {
    const rpm = v / R * g * spec.final * RPM; if (rpm > E.limiter) break;
    const thrust = wotTorque(E, rpm, rpm >= E.vtec) * g * spec.final * spec.eta / R;
    if (thrust >= .6 * spec.CdA * v * v + spec.tyre.crr * (1 + v * v / 5200) * m * G) best = Math.max(best, v);
  }
  return Math.min(best * 3.6, spec.speedLimit);
}
