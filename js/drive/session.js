// A drive: the car on a road, the driver aids, the barriers and the stopwatch.
// No DOM and no three.js here, so the tests can take it out for a lap.
import { Vehicle } from '../sim/vehicle.js';
import { AutoClutch, autoGear } from '../sim/driver.js';
import { G, clamp } from '../sim/spec.js';
import { Traffic } from './traffic.js';
import { Electrics } from './electrics.js';

const DT = .001, ORDER = [-1, 0, 1, 2, 3, 4, 5, 6];
// the outline of the car: which axle, metres past it, metres to the left. SIDE is half its width
const SIDE = .88, CORNERS = [[1, .90, .60], [1, .90, -.60], [1, .62, .87], [1, .62, -.87], [-1, -1.0, .62], [-1, -1.0, -.62], [-1, -.72, .87], [-1, -.72, -.87]];

export class Session {
  // world (js/world/course.js): { road, spawn, lim or edges(s), lane or lanesAt(s), line?, ends?, open? }
  // mode: manual | easy | auto; steer: auto | assist | free
  constructor({ spec, world, site = 'lane', mode = 'manual', steer = 'auto', lamps = 0, sweep = false, odo = 0 }) {
    this.world = world; this.site = site; this.car = new Vehicle(spec); this.box = new AutoClutch(); this.el = new Electrics({ lamps, sweep, odo }); this.events = [];
    this.input = { throttle: 0, brake: 0, clutch: 0, steer: 0, hand: 0 }; this.at = {}; this.p = {};
    this.lim = world.lim ? [...world.lim] : world.edges(world.spawn.s, []); this.setMode(mode); this.steer = steer; this.traffic = world.traffic ? new Traffic(world) : null; this.me = { s: 0, d: 0, u: 0, len: 4.665, wid: 1.76 };
    this.reset();
  }
  setMode(m) { this.mode = m; this.box.reset(); this.drive = 1; }
  setSpec(spec) { this.car.setSpec(spec); }
  say(type, o = {}) { this.events.push({ type, ...o }); }

  // put the car back on the line. `here` keeps the place along the road
  reset({ here = false, running = this.car.on } = {}) {
    const w = this.world, sp = w.spawn, s = here ? this.at.s ?? sp.s : sp.s, L = this.lanes(s), lane = here ? this.laneAt(this.at.d ?? sp.d, L) : sp.d;
    // off the hard shoulder and into the left lane once the car rolls
    w.road.at(s, lane, this.p); this.laneD = this.laneAt(lane, L); this.line = lane; this.hold = L && Math.abs(lane - this.laneD) > 1 ? lane : null; this.told = false; this.turning = 0; this.car.reset({ x: this.p.x, z: this.p.z, yaw: this.p.yaw, running });
    this.hint = -1; this.locate(); this.hits = 0; this.wall = 0; this.scrape = 0; this.t = 0; this.idle = 0; this.swerve = 0; this.cranking = 0; this.wantFirst = false; this.el.reset(running); this.moveTo = null;
    this.run = { armed: true, on: false, t: 0, d: 0, t60: null, t100: null, t400: null, v400: null }; this.brk = null; this.out = 0;
    if (!here || !this.lap) this.lap = { on: false, done: false, t: 0, sector: 0, splits: [], hits: 0, last: this.at.s };
    this.lap.last = this.at.s; this.box.reset(); if (!here || !this.others) this.traffic?.reset(this.at.s); this.others = this.traffic?.cars;
    if (this.mode === 'manual') this.input.hand = 1; else { this.input.hand = 0; this.drive = 1; if (running) this.car.gear = 1; }
  }
  // the middle of every lane at a place along the road, left to right; nothing where there is only one
  lanes(s = this.at.s) { return this.world.lanesAt?.(s); }
  laneAt(d, L = this.lanes()) { return L ? L.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a) : this.world.lane; }
  locate() {
    const c = this.car, o = this.world.road.locate(c.x, c.z, this.hint, this.at), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), lx = fz, lz = -fx;
    this.hint = o.i; this.dir = fx * o.tx + fz * o.tz >= 0 ? 1 : -1;
    c.road.slopeF = o.g * (o.tx * fx + o.tz * fz) + o.b * (-o.tz * fx + o.tx * fz); c.road.slopeL = o.g * (o.tx * lx + o.tz * lz) + o.b * (-o.tz * lx + o.tx * lz);
    // what the wheels feel: crests and dips, the surface, the joints of a viaduct
    c.road.curve = o.vk || 0; c.road.rough = this.world.rough ?? 0; c.road.joint = this.world.joint ? this.world.joint(o.s) : 0; c.sx = o.s; c.along = this.dir;
  }

  // ---- the driver's hands ------------------------------------------------------
  // one press: key to ON, a moment for the warning lights to prove themselves, then START
  start() {
    const c = this.car; if (c.on || c.crank > 0 || this.cranking > 0) return this.turnKey(0);
    const cold = this.el.key < 2; this.el.turnKey(2); if (this.mode !== 'manual') { c.gear = 0; c.ctl.clutch = 1; this.wantFirst = true; } else if (c.gear !== 0 && c.bite(this.input.clutch) > .02) return 'clutch';
    this.cranking = cold ? this.el.prime : .01; return '';
  }
  turnKey(k) { if (k < 2) { this.car.stop(); this.cranking = 0; this.wantFirst = false; } this.el.turnKey(k); return ''; }
  gear(g) { const why = this.car.shift(g); if (why) this.say('grind', { why, g }); else this.say('gear', { g }); return why; }
  paddle(d) {
    const c = this.car; if (this.mode === 'manual') { const g = ORDER[ORDER.indexOf(c.gear) + d]; return g === undefined ? 'end' : this.gear(g); }
    const from = this.box.busy ? this.box.target : c.gear, g = from + d; if (g < -1 || g > c.s.gears.length) return 'end';
    if (this.box.request(c, g)) { this.say('gear', { g }); return ''; }
    if (d < 0 && g > 0) this.say('deny', { why: 'speed' }); else if (g < 0) this.say('deny', { why: 'moving' }); return 'deny';
  }

  // one lane over, or half a car's width where there is only one lane
  shiftLane(d) { const L = this.lanes(); if (!L) return; if (this.hold !== null) { if (d > 0) this.pullOut(true); return; } const i = L.indexOf(this.laneAt(this.laneD)), to = L[clamp(i + d * this.dir, 0, L.length - 1)]; if (to !== this.laneD) this.move(to, d); }
  blink(d) { const e = this.el; if (!e.hazard && e.turn !== d) e.signal(d); }
  // from the hard shoulder into the left lane: rolling, signalling, and with nobody about to arrive in it
  pullOut(now) {
    const c = this.car, W = this.world; if (c.u < 1.2 && !now) return; this.blink(1); const ends = W.edges && W.edges(this.at.s + this.dir * (25 + Math.abs(c.u) * 3.5), this.q ||= [])[0] > this.hold - .15;
    if (now || ends || c.u > 2.5 && (!this.traffic || this.traffic.clear(this.me, this.laneD))) { this.hold = null; this.moveTo = this.laneD; }
  }
  // the lane on the left runs out ahead: over to the next one in good time, as soon as there is a gap
  merge() {
    const v = Math.abs(this.car.u), first = x => this.lanes(this.at.s + this.dir * x)[0], far = first(clamp(v * 6, 60, 200)); if (this.laneD > far - 1) { this.told = false; return; }
    if (!this.told) { this.told = true; this.blink(1); this.say('merge'); } if (this.laneD < first(clamp(v * 2.2, 22, 70)) - 1 || !this.traffic || this.traffic.clear(this.me, far)) this.laneD = this.moveTo = far;
  }
  // somebody behind would like to know which way the car is going
  move(to, d) { this.laneD = to; this.moveTo = to; if (!this.el.hazard && this.el.turn !== d && Math.abs(this.car.kmh) > 30) this.say('nosignal', { d }); }

  // which way along the road the car is meant to go. Route 9 and a timed run only go one way, elsewhere it is wherever the car points
  get want() { const W = this.world; return W.lanesAt || W.line && this.steer === 'auto' ? 1 : this.dir; }
  // Steering that keeps to a line `d` metres across the road: turn as much as the road does a quarter of a second ahead, then a
  // little more or less to close whatever gap and angle there is to the line. It never asks for more than the tyres have: it goes
  // back to the line no faster than it can straighten up again, and holds the front wheels where they still bite.
  follow(d) {
    const W = this.world, c = this.car, s = c.s, o = this.at, v = Math.max(1, Math.abs(c.u)), q = this.want, D = W.lanesAt ? d : d * q, p = W.road.at(o.s + q * v * .25, 0, this.p), bend = q * p.k / (1 - p.k * D), ld = clamp(v * .5, 5, 60), A = s.tyre.mu * c.road.mu * G;
    let e = c.yaw + Math.atan2(c.v, Math.max(3, c.u)) - o.yaw - (q < 0 ? Math.PI : 0); e = Math.atan2(Math.sin(e), Math.cos(e)); const y = (D - o.d) * q, back = Math.sign(y) * Math.min(Math.abs(y) / ld, Math.sqrt(.8 * A * Math.abs(y)) / v, .5), most = 1.04 * A / (v * v);
    // facing the wrong way: round through the side of the road with more room
    if (Math.abs(e) > 1.9) this.turning ||= o.d > (this.lim[0] + this.lim[1]) / 2 ? 1 : -1; else if (Math.abs(e) < 1.2) this.turning = 0;
    const k = clamp(bend + 2 * (back + (this.turning || Math.sin(e))) / ld, -most, most), lock = s.steer.lock * Math.PI / 180, path = c.u > 5 ? Math.atan2(c.v + c.r * s.a, c.u) : 0, bite = c.u > 5 ? .155 : 9;
    return clamp(clamp(Math.atan(s.L * k) + v * v * k * .0042 + (v * k + c.r) * .035, -path - bite, -path + bite) / lock, -1, 1);
  }
  steering(dt) {
    const c = this.car, s = c.s, v = Math.abs(c.u), lock = s.steer.lock * Math.PI / 180, room = clamp(Math.atan(s.L * 1.3 * s.tyre.mu * G / Math.max(v * v, 1)) + .075, 0, lock) / lock;
    // Once the car is sliding, the front wheels want to roll the way the car is really going, and turn themselves that way. A hand resting on the
    // wheel lets them; steering against the slide has the whole lock to use, not only what a gripping tyre can take.
    const x0 = this.input.steer, path = Math.atan2(c.v + c.r * s.a, Math.max(4, c.u)), slide = c.u > 4 ? clamp((Math.abs(Math.atan2(c.v, c.u)) - .06) / .12, 0, 1) : 0, own = -path / lock * slide;
    let t = clamp(x0 * room + own * (x0 * own < 0 ? 1 - Math.abs(x0) : 1), -1, 1); this.sliding = slide;
    if (this.steer !== 'free' && c.u > -.5) {
      const L = this.lanes(), x = this.input.steer; let d;
      if (L) { if (this.hold !== null) this.pullOut(); this.merge(); if (Math.abs(x) > .45 && !this.swerve) { this.shiftLane(Math.sign(x)); this.swerve = 1; } else if (Math.abs(x) < .25) this.swerve = 0; const w = Math.min(1.7, Math.abs(c.u) * .16) * dt; d = this.line += clamp((this.hold ?? this.laneD) - this.line, -w, w); } else d = this.world.lane + x * 1.5;
      const auto = this.follow(d); t = this.steer === 'auto' ? auto : clamp(t + auto * .55, -Math.max(room, -own), Math.max(room, own));
    }
    const rate = (this.steer === 'auto' ? 2.4 : 3.4) * dt; c.ctl.steer += clamp(t - c.ctl.steer, -rate, rate);
  }

  update(dt) {
    if (!(dt > 0)) return; const c = this.car, i = this.input, n = Math.max(1, Math.round(dt / DT)), h = dt / n; this.t += dt; this.steering(dt);
    if (this.cranking > 0 && (this.cranking -= dt) <= 0) { this.cranking = 0; if (this.mode === 'manual') c.ctl.clutch = i.clutch; if (!c.start()) this.say('noclutch'); }
    c.ctl.brake = i.brake; c.ctl.hand = i.hand; const stalls = c.stalls, u0 = c.u, x0 = c.odo;
    if (this.mode === 'manual') { c.ctl.clutch = i.clutch; c.ctl.throttle = i.throttle; for (let k = 0; k < n; k++) c.step(h); }
    else {
      if (this.wantFirst && c.on) { this.wantFirst = false; c.ctl.clutch = 1; c.gear = this.drive; }
      if (this.mode === 'auto') { const g = autoGear(c, i.throttle, i.brake, this.box); if (g) this.box.request(c, g); }
      for (let k = 0; k < n; k++) { this.box.update(c, h, i.throttle); c.step(h); }
    }
    for (const e of c.events.splice(0)) this.events.push(e);
    this.locate(); this.barrier(dt); this.meet(dt); this.clock(dt, u0, c.odo - x0); if (c.stalls > stalls) this.run.on = false;
    if (this.moveTo !== null && Math.abs(this.at.d - this.moveTo) < .45) { this.moveTo = null; this.el.settled(); }
    this.el.update(dt, c); for (const k of this.el.ev.splice(0)) this.say('switch', { k });
  }

  // The rail and the concrete: whichever corner of the car gets there first is stopped, everything else keeps going, so a nose
  // turned into the wall swings the tail round and a glancing touch straightens the car out. The wall also drags along the paint.
  barrier(dt) {
    const c = this.car, o = this.at, W = this.world, S = c.s, [a, b] = W.edges ? W.edges(o.s, this.lim) : this.lim; this.scrape = Math.max(0, this.scrape - dt * 4); this.wall = Math.max(0, this.wall - dt); this.out = Math.max(0, this.out - dt);
    if (W.ends) this.shut(W.ends);
    const nx = -o.tz, nz = o.tx, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), n = -sy * nx - cy * nz, l = -cy * nx + sy * nz;      // how far across the road the nose and the left side point
    const to = o.yaw + (this.want < 0 ? Math.PI : 0), e = Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw));
    // where a slip road leaves there is no rail: the car is led back to the main road, nothing more
    const over = o.d < a ? o.d - a : o.d > b ? o.d - b : 0;
    if (over && W.open?.(o.s, over > 0)) {
      const push = clamp(over, -2.4 * dt, 2.4 * dt), out = (c.u * n + c.v * l) * Math.sign(over), k = Math.min(1, dt * 4); c.x -= nx * push; c.z -= nz * push; if (out <= 0) return;
      c.u -= n * out * Math.sign(over) * k; c.v -= l * out * Math.sign(over) * k; c.yaw += e * k; if (!this.out) this.say('exit'); this.out = 6; return;
    }
    let deep = 0, px = 0, py = 0, sum = 0; for (const [end, x, y] of CORNERS) { const X = end * (end > 0 ? S.a : S.b) + x, d = o.d + X * n + y * l, q = d < a - SIDE ? d - a + SIDE : d > b + SIDE ? d - b - SIDE : 0; if (q) { if (Math.abs(q) > Math.abs(deep)) deep = q; const w = Math.abs(q) + .01; px += X * w; py += y * w; sum += w; } } px /= sum; py /= sum;
    if (!deep || W.open?.(o.s, deep > 0)) return; const side = Math.sign(deep), push = clamp(deep, -.3, .3); if (Math.abs(e) > 1.9) this.turning = side; c.x -= nx * push; c.z -= nz * push;
    // the blow at that corner: straight back from the wall, and against the sliding
    const m = S.m, I = S.Izz, vx = c.u - c.r * py, vy = c.v + c.r * px, out = (vx * n + vy * l) * side, along = vx * l - vy * n; if (out > 0) {
      const rn = px * l - py * n, rt = -px * n - py * l, j = (1 + clamp(.28 - out * .03, .06, .28)) * out / (1 / m + rn * rn / I), t = clamp(-along / (1 / m + rt * rt / I), -.34 * j, .34 * j), fx = -side * n * j + l * t, fy = -side * l * j - n * t, du = fx / m;
      c.u += du; c.v += fy / m; c.r += (px * fy - py * fx) / I; for (let k = 0; k < 4; k++) c.w[k] = Math.max(0, c.w[k] + du / S.tyre.R);
      this.scrape = Math.min(1, Math.max(this.scrape, (.22 + out * .3) * Math.min(1, (Math.abs(along) + out) / 4))); if (out > 1.1 && !this.wall) { this.hits++; this.lap.hits++; this.say('hit', { hard: out }); }
    }
    // nose against the wall and the foot still down: shuffle round until there is a way out
    if (Math.abs(c.u) < 2.5 && c.ctl.throttle > .1 && Math.abs(e) > .12) c.yaw += clamp(this.turning ? -this.turning : e, -.8, .8) * dt; this.wall = .6;
  }

  // the road is closed at both ends with water barriers
  shut([a, b]) {
    const c = this.car, o = this.at, over = o.s < a ? o.s - a : o.s > b ? o.s - b : 0; if (!over) return; c.x -= o.tx * over; c.z -= o.tz * over; const v = c.u * this.dir * Math.sign(over); if (v <= 0) return;
    if (v > 1.5 && !this.wall) { this.hits++; this.lap.hits++; this.scrape = Math.min(1, .3 + v * .08); this.say('hit', { hard: v, end: true }); } this.wall = .6; c.u *= -.12; c.v *= .3; c.r = 0; for (let k = 0; k < 4; k++) c.w[k] = c.u / c.s.tyre.R;
  }

  // ---- other vehicles, moving or parked --------------------------------------------
  meet(dt) {
    const c = this.car, o = this.at, me = this.me, P = this.world.parked; if (!this.traffic && !P) return; me.s = o.s; me.d = o.d; me.u = c.u * this.dir; this.traffic?.step(dt, me);
    if (P) for (const q of P.list) this.touch({ ...q, s: q.s + P.period * Math.round((o.s - q.s) / P.period), u: 0, m: Infinity }, q.s + P.period * Math.round((o.s - q.s) / P.period) - o.s);
    else for (const q of this.traffic.cars) this.touch(q, this.traffic.gap(o.s, q.s));
  }
  touch(q, ds) {
    const c = this.car, o = this.at, me = this.me, dd = q.d - o.d, px = (q.len + me.len) / 2 - Math.abs(ds), py = (q.wid + me.wid) / 2 - Math.abs(dd); if (px <= 0 || py <= 0) return;
    const qu = q.u * (q.dir ?? 1), m = c.s.m, k = q.m === Infinity ? 1 : q.m / (q.m + m), first = !this.wall, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
    if (px < py * 1.6 || Math.abs(me.u - qu) > 9 && px < 1.2) {                                       // nose to tail
      const f = Math.sign(ds) || 1, close = (me.u - qu) * f; c.x -= o.tx * px * f; c.z -= o.tz * px * f; if (close <= 0) return; const dv = close * k * 1.12 * f; me.u -= dv; c.u -= dv * this.dir; c.v *= .5; for (let i = 0; i < 4; i++) c.w[i] = c.u / c.s.tyre.R; if (q.m !== Infinity) q.u = Math.max(0, q.u + dv * m / q.m * (q.dir ?? 1)); this.scrape = Math.min(1, .3 + close * .1);
      if (close > .8 && first) { this.hits++; this.lap.hits++; this.say('crash', { hard: close, ahead: f * this.dir > 0 }); } this.wall = .6;
    } else {                                                                                            // side by side
      const f = Math.sign(dd) || 1, nx = -o.tz * f, nz = o.tx * f; c.x -= nx * py; c.z -= nz * py; const vn = (-sy * c.u - cy * c.v) * nx + (-cy * c.u + sy * c.v) * nz; if (vn > 0) { c.v += vn * (cy * nx - sy * nz) * 1.1; const to = o.yaw + (this.dir < 0 ? Math.PI : 0); c.r = c.r * .4 + Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw)) * 2.2; c.u *= 1 - Math.min(.2, vn * .04); }
      this.scrape = Math.min(1, .3 + Math.abs(vn) * .3); if (vn > .5 && first) { this.hits++; this.lap.hits++; this.say('crash', { hard: vn, side: true }); } this.wall = .6;
    }
  }

  // ---- stopwatch -----------------------------------------------------------------
  clock(dt, u0, moved) {
    const c = this.car, R = this.run, v = c.kmh, v0 = u0 * 3.6;
    if (Math.abs(c.u) < .15) { this.idle += dt; if (this.idle > .25 && !R.armed) Object.assign(R, { armed: true, on: false }); } else this.idle = 0;
    if (R.armed && !R.on && c.u > .15) { R.roll = (R.roll || 0) + moved; if (R.roll > .3) Object.assign(R, { armed: false, on: true, t: 0, d: 0, t60: null, t100: null, t400: null, v400: null, roll: 0 }); } else if (R.armed) R.roll = 0;
    if (R.on) {
      R.t += dt; R.d += moved; const cross = k => R.t - dt * (v - k) / Math.max(1e-6, v - v0);
      if (R.t60 === null && v >= 60) R.t60 = cross(60); if (R.t100 === null && v >= 100) { R.t100 = cross(100); this.say('t100', { t: R.t100 }); }
      if (R.d >= 400) { R.t400 = R.t - (R.d - 400) / Math.max(1, c.u); R.v400 = v; R.on = false; this.say('t400', { t: R.t400, v }); }
      if (v < v0 - .02 && (this.input.brake > .1 || c.u < 1)) R.on = false;
    }
    // stopping distance from 100, taken whenever the driver really brakes from above it
    if (this.input.brake > .4) { if (!this.brk && v0 >= 100 && v < 100) this.brk = { d: 0, t: 0 }; else if (this.brk) { this.brk.d += moved; this.brk.t += dt; if (c.u < .3) { this.say('b100', { d: this.brk.d, t: this.brk.t }); this.brk = null; } } } else if (v < 99.9 || v > 101) this.brk = null;
    // against the clock, from the line at one end of the mountain road to the line at the other
    const T = this.world.line; if (!T) return; const L = this.lap, s = this.at.s, passed = x => L.last < x && s >= x && s - x < 60, late = x => (s - x) / Math.max(1, c.u); if (L.on) L.t += dt;
    if (this.dir > 0 && passed(T.start)) { Object.assign(L, { on: true, done: false, t: late(T.start), sector: 0, splits: [], hits: 0 }); this.say('line'); }
    else if (L.on) {
      if (L.sector < T.marks.length && passed(T.marks[L.sector][0])) { const t = L.t - late(T.marks[L.sector][0]); L.splits.push(t); this.say('split', { n: L.sector, name: T.marks[L.sector][1], t }); L.sector++; }
      if (passed(T.finish)) { L.on = false; L.done = true; L.t -= late(T.finish); this.say('lap', { t: L.t, hits: L.hits, splits: [...L.splits] }); }
    }
    L.last = s;
  }
  // fastest sensible speed for the bend coming up, km/h, and how far away it is
  advice() {
    const r = this.world.road; if (!r.K) return null; const v = Math.max(3, this.car.u), mu = this.car.s.tyre.mu; let worst = null;
    for (let x = 4; x < 160; x += 4) { const k = Math.abs(r.at(this.at.s + this.dir * x, 0, this.p).k), vc = Math.sqrt(mu * .68 * G / Math.max(k, 1e-4)), need = (v * v - vc * vc) / (2 * x), q = need / (mu * G * .7); if (!worst || q > worst.q) worst = { q, v: vc * 3.6, x, k }; }
    return worst;
  }
}
