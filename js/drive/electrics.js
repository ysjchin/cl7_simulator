// The car's electrics: ignition key, lamps, indicators, warning lights, gauges and chimes.
// No DOM and no three.js here, so the tests can turn the key.
import { clamp } from '../sim/spec.js';
import { CAR } from '../data/car.js';

export const FLASH = 60 / 85;                                             // seconds per blink: 85 a minute
// seconds a healthy warning light stays on once the key reaches ON, so you can see that its bulb works
export const CHECK = { brake: 1.6, fuel: 1.6, belt: 1.6, door: 1.6, boot: 1.6, key: 2, abs: 2.6, srs: 6 };
const WHEEL = CAR.steerLock * CAR.steerRatio, ease = (a, b, tau, dt) => b + (a - b) * Math.exp(-dt / tau), smooth = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

export class Electrics {
  // lamps: 0 off, 1 small, 2 headlamps; sweep: needles run to the end and back when the key is turned
  constructor({ lamps = 0, sweep = false, fuel = .7, odo = 0 } = {}) {
    this.key = 0; this.t = 99; this.beam = lamps; this.high = false; this.fog = false; this.turn = 0; this.hazard = false; this.phase = 0; this.count = 0; this.armed = false; this.done = false; this.pass = 0; this.horn = false;
    this.belt = true; this.door = false; this.boot = false; this.fuel = fuel; this.temp = 32; this.ran = 0; this.km = 0; this.base = odo; this.show = ''; this.ev = [];
    this.sweep = sweep; this.sw = -1; this.dial = { glow: .42, sweep: 0, fuel: 0, temp: 0 }; this.lit = {}; this.out = {}; this.bell = 0; this.nag = 0;
  }
  // how long the driver waits at ON before turning to START
  get prime() { return this.sweep ? 1.75 : .7; }
  get odo() { return this.base + this.km; }

  // 0 locked, 1 accessories, 2 on. START is a push past ON and belongs to the engine
  turnKey(k) { if (k === this.key) return; this.ev.push('key'); if (k >= 2 && this.key < 2) { this.t = 0; this.nag = 0; if (this.sweep) this.sw = 0; } if (k < 2) { this.turn = 0; this.sw = -1; } this.key = k; }
  reset(running) { this.key = running ? 2 : 0; this.t = 99; this.turn = 0; this.hazard = false; this.sw = -1; this.nag = 99; this.horn = false; this.ev.length = 0; }
  // every switch answers with '' or with the reason nothing happened
  signal(d) { if (this.key < 2) return 'key'; this.turn = this.turn === d ? 0 : d; if (!this.hazard) this.phase = 0; this.count = 0; this.armed = this.done = false; if (this.turn && !this.hazard) this.ev.push('tick'); return ''; }
  warn() { this.hazard = !this.hazard; if (this.hazard) { this.phase = 0; this.ev.push('tick'); } return ''; }
  lamps(n) { this.beam = this.beam === n ? (n === 2 ? 1 : 0) : n; if (this.beam < 2) this.high = false; if (!this.beam) this.fog = false; this.ev.push('click'); return ''; }
  main() { this.ev.push('click'); if (this.beam < 2) { this.pass = .45; return 'pass'; } this.high = !this.high; return ''; }   // without headlamps: a flash to say hello
  mist() { this.fog = !this.fog; if (this.fog && !this.beam) this.beam = 1; this.ev.push('click'); return ''; }
  toggle(k) { this[k] = !this[k]; this.nag = 0; this.bell = 0; this.ev.push(k === 'belt' ? 'click' : 'clunk'); return ''; }
  // a lane change never turns the wheel far enough to cancel the stalk, so the driver's finger does it
  settled() { if (this.turn && !this.armed) this.done = true; }

  // car: { on, crank, u, ctl: { steer, hand } }
  update(dt, car) {
    const on = this.key >= 2, run = car.on, kmh = Math.abs(car.u) * 3.6, start = car.crank > 0, D = this.dial, L = this.lit; if (on) this.t += dt; this.ran = run ? this.ran + dt : 0; this.pass = Math.max(0, this.pass - dt); this.km += Math.abs(car.u) * dt / 1000;
    if (this.turn && !this.hazard) { const a = car.ctl.steer * WHEEL * this.turn; if (a > 90) this.armed = true; else if (this.armed && a < 20 || this.done && this.count > 2) { this.turn = 0; this.armed = this.done = false; } }
    if (this.hazard || this.turn) { const was = this.phase; this.phase += dt / FLASH; if (was < .5 && this.phase >= .5) this.ev.push('tock'); if (this.phase >= 1) { this.phase %= 1; this.count++; this.ev.push('tick'); } } else this.phase = 0;
    // chimes: belt, open door or boot on the move, lamps or key left behind
    this.nag += dt; const open = this.door || this.boot, ring = on && !this.belt && (this.nag < 6 || kmh > 10) || on && open && kmh > 5 || !on && this.door && (this.beam > 0 || this.nag < 5); this.bell = ring ? this.bell - dt : 0; if (ring && this.bell <= 0) { this.bell = !on && this.beam ? .5 : .9; this.ev.push('chime'); }
    // gauges
    this.temp = run ? ease(this.temp, 91, 70, dt) : ease(this.temp, 28, 600, dt); D.fuel = ease(D.fuel, on ? this.fuel : 0, .5, dt); D.temp = ease(D.temp, on ? clamp((this.temp - 42) / 26, 0, 1) * .5 + clamp((this.temp - 104) / 14, 0, 1) * .5 : 0, .5, dt);
    D.glow = ease(D.glow, start ? .5 : on ? 1 : this.key ? .8 : .42, .16, dt); if (this.sw >= 0) { this.sw += dt; D.sweep = this.sw < .85 ? smooth(this.sw / .75) : 1 - smooth((this.sw - .85) / .8); if (this.sw > 1.65) { this.sw = -1; D.sweep = 0; } } else D.sweep = 0;
    // which lights are on
    const chk = k => on && this.t < CHECK[k], all = this.show === 'all', blink = (this.nag % .8) < .4;
    L.oil = on && (!run || this.ran < .5); L.batt = on && (!run || this.ran < .25); L.mil = on && (!run || this.ran < .9); L.eps = on && (!run || this.ran < 1.4); L.brake = on && (car.ctl.hand > 0 || chk('brake')); L.abs = chk('abs'); L.srs = chk('srs'); L.key = chk('key'); L.fuel = on && (chk('fuel') || this.fuel < .1); L.belt = on && (this.belt ? chk('belt') : this.nag < 6 || kmh > 10 ? blink : true); L.door = this.door || chk('door'); L.boot = this.boot || chk('boot');
    const f = this.phase < .5; L.left = (this.hazard || this.turn < 0) && f; L.right = (this.hazard || this.turn > 0) && f; L.small = this.beam > 0; L.fog = this.fog; L.high = this.beam === 2 && this.high || this.pass > 0;
    const o = this.out; o.small = L.small; o.low = this.beam === 2; o.high = L.high; o.fog = L.fog; o.left = L.left; o.right = L.right; if (this.show) for (const k in L) L[k] = all || k === this.show;
  }
}
