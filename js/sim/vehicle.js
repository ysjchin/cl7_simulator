// The car: K20A, clutch, 6-speed, helical LSD, four tyres, sprung body.
// Pure numbers, no DOM and no three.js, so it runs in Node for tests and in the
// background for the dyno sheet. Call step(dt) with dt of about 1 ms.
//
// Axes: u forward, v to the LEFT, r yaw rate counter-clockwise from above.
// World: x east, z south (three.js), yaw 0 looks down -z.
import { G, RPM, clamp, wotTorque, steadyBoost, friction } from './spec.js';

const MFB = 1.886, MFC = 1.45;                       // tyre curve, peak 1.0 at slip 1.0
const mf = s => Math.sin(MFC * Math.atan(MFB * s));
const V0 = 2.2;                                      // below this speed slip is regularised, m/s
const RHO = 1.2;

export class Vehicle {
  constructor(spec) {
    this.ctl = { throttle: 0, brake: 0, clutch: 0, steer: 0, hand: 0 };
    this.road = { slopeF: 0, slopeL: 0, mu: 1, drag: 0 };
    this.events = [];
    this.stalls = 0;
    this.setSpec(spec);
    this.reset();
  }
  setSpec(spec) { this.s = spec; if (this.gear === undefined) this.gear = 0; }

  reset({ x = 0, z = 0, yaw = 0, speed = 0, gear = 0, running = false } = {}) {
    this.x = x; this.z = z; this.yaw = yaw;
    this.u = speed; this.v = 0; this.r = 0;
    this.ax = 0; this.ay = 0;
    this.phi = 0; this.dphi = 0; this.th = 0; this.dth = 0;
    this.gear = gear;
    const w = speed / this.s.tyre.R;
    this.w = [w, w, w, w];                            // FL FR RL RR, rad/s
    this.fz = [0, 0, 0, 0]; this.slip = [0, 0, 0, 0]; this.kap = [0, 0, 0, 0]; this.abs = [1, 1, 1, 1];
    this.on = running; this.crank = 0; this.cut = false; this.vtec = 0; this.vtecOn = false; this.bar = 0;
    this.we = running ? this.s.engine.idle / RPM : 0;
    if (running && gear) this.we = Math.max(this.we, w * this.ratio(gear));
    this.idleI = 0; this.flare = 0; this.load = 0; this.te = 0;
    this.tc = 0; this.tcap = 0; this.slipC = 0; this.engaged = 0; this.locked = false; this.wc = 0;
    this.heat = 40; this.brakeT = [60, 50]; this.odo = 0; this.absOn = false; this.overrev = false;
    this.spinning = 0; this.held = false;
  }

  // ---- things the driver does -------------------------------------------------
  ratio(g = this.gear) { const s = this.s; return g === 0 ? 0 : (g < 0 ? -s.reverse : s.gears[g - 1]) * s.final; }
  get rpm() { return this.we * RPM; }
  get kmh() { return this.u * 3.6; }
  get gearRpm() { return Math.abs(this.wc) * RPM; }   // engine speed the gearbox is asking for

  start() {
    if (this.on || this.crank > 0) return true;
    if (this.gear !== 0 && this.bite() > .02) return false;
    this.crank = .75; return true;
  }
  stop() { this.on = false; this.crank = 0; }
  bite(p = this.ctl.clutch) { const c = this.s.clutch; return clamp((c.free - p) / (c.free - c.full), 0, 1); }

  // returns '' when the gear goes in, otherwise why it did not
  shift(g) {
    if (g === this.gear) return '';
    if (g !== 0) {
      if ((this.on || this.crank > 0) && this.ctl.clutch < this.s.clutch.free + .18) return 'clutch';
      if (g < 0 && Math.abs(this.u) > .7) return 'moving';
      if (g > 0 && this.u / this.s.tyre.R * this.ratio(g) * RPM > 10400) return 'speed';
    }
    this.gear = g; this.locked = false; return '';
  }

  // ---- engine -----------------------------------------------------------------
  engineTorque(dt) {
    const E = this.s.engine, rpm = this.we * RPM;
    if (this.crank > 0) {
      this.crank -= dt; this.we += (27 - this.we) * Math.min(1, dt * 15);
      if (this.crank <= 0) { this.on = true; this.we = 70; this.idleI = 0; this.flare = 420; }
      return 0;
    }
    if (!this.on) { this.load = 0; this.vtec = 0; this.bar = 0; return this.we > .5 ? -friction(rpm) - 16 : 0; }
    if (rpm > E.limiter) this.cut = true; else if (rpm < E.limiter - 190) this.cut = false;

    this.flare = Math.max(0, this.flare - 95 * dt);
    const err = E.idle + this.flare - rpm;
    this.idleI = clamp(this.idleI + err * 20 * dt, -12000, 15000);
    const qi = clamp(12700 + err * 40 + this.idleI, 0, 30000);
    const p = this.ctl.throttle;

    const want = rpm > E.vtec - (this.vtecOn ? 220 : 0) && p > .32;
    this.vtecOn = want; this.vtec += ((want ? 1 : 0) - this.vtec) * Math.min(1, dt / .025);

    const B = E.boost;
    if (B) {
      const t = steadyBoost(E, rpm) * clamp(p * 1.4 - .15, 0, 1);
      this.bar += (t - this.bar) * Math.min(1, dt / (B.type === 'sc' ? .05 : t > this.bar ? B.tau * clamp(4600 / Math.max(rpm, 1500), .5, 2) : .12));
    }
    const lo = wotTorque(E, rpm, false, this.bar), hi = wotTorque(E, rpm, true, this.bar);
    const wot = lo + (hi - lo) * this.vtec, fr = friction(rpm);
    // Part throttle: the plate chokes, so air flow is roughly fixed and torque goes as
    // 1/rpm. That is what stops a real engine from running away, and from stalling.
    const q = (p > 0 ? 2.6e6 * Math.pow(p, 1.9) * E.disp / 1998 * (1 + this.bar) : 0) + qi;
    const full = wot + fr, ti = this.cut ? 0 : Math.min(full, q / Math.max(rpm, 250));
    this.load = ti / full;
    return ti - fr - (9 + .0011 * rpm) * (1 - this.load);
  }

  // ---- one step ---------------------------------------------------------------
  step(dt) {
    const s = this.s, c = this.ctl, w = this.w, T = s.tyre, R = T.R, m = s.m, S = s.susp, rd = this.road;
    const u = this.u, v = this.v, r = this.r, au = Math.abs(u);

    // ---- vertical loads: weight, springs, aero
    const cosS = 1 / Math.sqrt(1 + rd.slopeF * rd.slopeF + rd.slopeL * rd.slopeL);
    const q = .5 * RHO * s.aero.area * u * u, W = m * G * cosS;
    const hr = .09, arm = s.cgHeight - hr;
    const kpF = .5 * S.kF * s.tF * s.tF + S.arbF, kpR = .5 * S.kR * s.tR * s.tR + S.arbR, kp = kpF + kpR;
    const Ix = 520, cp = 2 * S.zeta * Math.sqrt(kp * Ix);
    const kt = 2 * S.kF * s.a * s.a + 2 * S.kR * s.b * s.b, Iy = 2200, ct = 2 * S.zeta * Math.sqrt(kt * Iy), anti = .3;
    const mr = kp * this.phi + cp * this.dphi, mt = kt * this.th + ct * this.dth;
    const long = mt / s.L + anti * m * this.ax * s.cgHeight / s.L;            // + moves load rearward
    const latF = mr * (kpF / kp) / s.tF + s.wf * m * this.ay * hr / s.tF;     // + moves load to the right side
    const latR = mr * (kpR / kp) / s.tR + (1 - s.wf) * m * this.ay * hr / s.tR;
    const f0 = (W * s.wf + q * s.aero.clF - long) / 2, r0 = (W * (1 - s.wf) + q * s.aero.clR + long) / 2;
    const fz = this.fz;
    fz[0] = Math.max(0, f0 - latF); fz[1] = Math.max(0, f0 + latF);
    fz[2] = Math.max(0, r0 - latR); fz[3] = Math.max(0, r0 + latR);

    // ---- contact patches
    const lock = s.steer.lock * Math.PI / 180, d = -c.steer * lock;
    // Ackermann: the inner wheel turns a little more
    const td = Math.tan(d), dl = Math.atan(td / (1 - td * s.tF / 2 / s.L)), dr = Math.atan(td / (1 + td * s.tF / 2 / s.L));
    let Fx = 0, Fy = 0, Mz = 0;
    const X = Vehicle.X, fx0 = X.fx, kfx = X.k;
    let slipMax = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, left = !(i & 1), px = front ? s.a : -s.b, py = (left ? .5 : -.5) * (front ? s.tF : s.tR);
      const vx = u - r * py, vy = v + r * px, dd = front ? (left ? dl : dr) : 0;
      const cd = Math.cos(dd), sd = Math.sin(dd), vl = vx * cd + vy * sd, vt = -vx * sd + vy * cd;
      const den = Math.max(Math.abs(vl), V0), N = fz[i], cam = front ? s.camF : s.camR;
      const mu = T.mu * rd.mu * clamp(1 - T.loadSens * (N / 4000 - 1), .6, 1.25);
      const kx = (w[i] * R - vl) / den, sy = -vt / den / T.alphaP, sx = kx / T.kappaP, sl = Math.sqrt(sx * sx + sy * sy);
      const g = sl > 1e-5 ? mu * N * mf(sl) / sl : mu * N * MFB * MFC;
      const fx = g * sx * cam.lon * 1.035, fy = g * sy * cam.lat * .92;
      // slope of fx against wheel speed, for the implicit solve
      const sx2 = sx + .02, sl2 = Math.sqrt(sx2 * sx2 + sy * sy), fx2 = mu * N * mf(sl2) / sl2 * sx2 * cam.lon * 1.035;
      fx0[i] = fx; kfx[i] = Math.max(0, (fx2 - fx) / .02 / T.kappaP / den * R);
      this.kap[i] = kx; this.slip[i] = sl; if (N > 200 && sl > slipMax) slipMax = sl;
      const bx = fx * cd - fy * sd, by = fx * sd + fy * cd;
      Fx += bx; Fy += by; Mz += px * by - py * bx;
    }

    // ---- brakes, with ABS on each wheel and EBD at the back
    const B = s.brake, fadeOf = t => 1 - .55 * clamp((t - B.fade) / 260, 0, 1);
    const tb = X.tb, kb = X.kb; let absOn = false, brakeSum = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2; let cap = 0;
      if (c.brake > 0) {
        cap = c.brake * B.torque * (front ? B.bias : 1 - B.bias) * .5 * fadeOf(this.brakeT[front ? 0 : 1]);
        if (!front) cap = Math.min(cap, .92 * T.mu * rd.mu * fz[i] * R);
        if (au > 1.8) {
          this.abs[i] = clamp(this.abs[i] + clamp((this.kap[i] + .102) * 150, -16, 6) * dt, .06, 1);
          if (this.abs[i] < .97) absOn = true;
        } else this.abs[i] = 1;
        cap *= this.abs[i];
      } else this.abs[i] = 1;
      if (!front) cap += c.hand * 1150;
      brakeSum += cap;
      const x = w[i] / .35, h = Math.tanh(x);
      tb[i] = cap * h; kb[i] = cap / .35 * (1 - h * h);
      this.brakeT[front ? 0 : 1] += Math.abs(tb[i] * w[i]) * dt / (front ? B.heatF : B.heatR);
    }
    this.absOn = absOn;
    for (let k = 0; k < 2; k++) this.brakeT[k] -= (this.brakeT[k] - 25) * (.0035 + .00035 * au) * B.cool * dt;

    // ---- engine, clutch, gearbox, diff
    const te = this.te = this.engineTorque(dt);
    const g = this.ratio(), e = this.engaged = this.bite();
    const C = s.clutch, hot = 1 - .5 * clamp((this.heat - C.hot) / 200, 0, 1);
    const cap = g === 0 ? 0 : C.cap * Math.pow(e, C.pow) * hot;
    const wc = this.wc = g * (w[0] + w[1]) / 2, slip = this.we - wc, ws = 2.2;
    const th = Math.tanh(slip / ws), cranking = this.crank > 0;
    const tc = cranking ? 0 : cap * th, kc = cranking ? 0 : cap / ws * (1 - th * th);
    const drive = tc * g > 0 ? g * s.eta : g / s.eta, gh = g / 2, dh = drive / 2;
    const D = s.lsd, bias = tc * g >= 0 ? D.tbr : D.coast, axle = Math.abs(tc * drive);
    const dlim = D.preload + .5 * axle * (bias - 1) / (bias + 1);
    const dw = w[0] - w[1], thd = Math.tanh(dw / .8), td0 = dlim * thd, kd = dlim / .8 * (1 - thd * thd);

    const Ie = s.engine.inertia, Iw = s.wheelInertia + (g !== 0 ? .012 * g * g / 4 : 0);
    // unknowns: change in engine, left wheel and right wheel speed over this step
    const A = X.A, b = X.b;
    A[0] = Ie / dt + kc;  A[1] = -kc * gh;  A[2] = -kc * gh;
    A[3] = -dh * kc;      A[4] = Iw / dt + dh * kc * gh + kd + R * kfx[0] + kb[0];  A[5] = dh * kc * gh - kd;
    A[6] = -dh * kc;      A[7] = dh * kc * gh - kd;                                 A[8] = Iw / dt + dh * kc * gh + kd + R * kfx[1] + kb[1];
    b[0] = te - tc; b[1] = dh * tc - td0 - R * fx0[0] - tb[0]; b[2] = dh * tc + td0 - R * fx0[1] - tb[1];
    solve3(A, b);
    if (!cranking) this.we = Math.max(0, this.we + b[0]);
    w[0] += b[1]; w[1] += b[2];
    for (let i = 2; i < 4; i++) w[i] += (-R * fx0[i] - tb[i]) / (s.wheelInertia / dt + R * kfx[i] + kb[i]);

    this.tc = tc; this.tcap = cap; this.slipC = slip;
    this.locked = g !== 0 && cap > Math.abs(tc) * 1.03 && Math.abs(slip) < 4.5;
    if (!this.locked) this.heat += Math.abs(tc * slip) * dt / C.heatCap;
    this.heat -= (this.heat - 40) * .014 * dt;

    // ---- chassis
    const slopeLen = 1 / cosS, gu = -G * rd.slopeF / slopeLen, gv = -G * rd.slopeL / slopeLen;
    const crr = T.crr * (1 + u * u / 5200), roll = crr * W * Math.tanh(u / .12);
    const drag = .5 * RHO * s.CdA * u * au + rd.drag * u;
    const Fd = tc * drive / R;
    const ax = (Fx - roll - drag) / m + gu, ay = Fy / m + gv;

    // Parked: brakes (or a dead engine left in gear) hold the car dead still on a hill
    const hold = brakeSum / R + (!this.on && !cranking && g !== 0 ? Math.min(cap, 24) * Math.abs(g) / R : 0) + crr * W;
    this.held = au < .06 && Math.abs(v) < .06 && Math.abs(r) < .05 && hold > Math.abs(Fd + m * gu) && hold > Math.abs(m * gv) * .2 && (brakeSum > 60 || Math.abs(Fd + m * gu) < crr * W || !this.on);
    if (this.held) {
      this.u = this.v = this.r = 0; w[0] = w[1] = w[2] = w[3] = 0;
      this.ax += (Fd / m * .28 - this.ax) * Math.min(1, dt / .05); this.ay = 0;   // nose lifts as the clutch bites
    } else {
      this.u += (ax + r * v) * dt; this.v += (ay - r * u) * dt; this.r += Mz / s.Izz * dt;
      if (au < 1.2) { const k = Math.exp(-dt * 6 * (1.2 - au)); this.v *= k; this.r *= k; }
      this.ax = ax - gu; this.ay = ay - gv;
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      this.x += (-sy * this.u - cy * this.v) * dt;
      this.z += (-cy * this.u + sy * this.v) * dt;
      this.yaw += this.r * dt; this.odo += Math.abs(this.u) * dt;
    }

    // ---- body on its springs
    this.dphi += (m * this.ay * arm - kp * this.phi - cp * this.dphi) / Ix * dt; this.phi += this.dphi * dt;
    this.dth += (m * this.ax * s.cgHeight * (1 - anti) - kt * this.th - ct * this.dth) / Iy * dt; this.th += this.dth * dt;

    // ---- things worth telling the driver about
    const spinF = Math.max(this.kap[0], this.kap[1]);
    this.spinning = spinF > .16 && c.throttle > .1 && Math.abs(w[0] * R - u) > 1 ? 1 : 0;
    const rpm = this.we * RPM;
    if (this.on && rpm < 380) {
      this.on = false; this.stalls++;
      this.events.push({ type: 'stall', braking: c.brake > .2, moving: au > 1.2, hand: c.hand > .5 });
    }
    if (rpm > s.engine.safeRpm + 550 && !this.overrev) { this.overrev = true; this.events.push({ type: 'overrev', rpm: Math.round(rpm) }); }
    if (rpm < s.engine.safeRpm) this.overrev = false;
  }
}
Vehicle.X = { fx: new Float64Array(4), k: new Float64Array(4), tb: new Float64Array(4), kb: new Float64Array(4), A: new Float64Array(9), b: new Float64Array(3) };

// in-place 3×3 solve, result left in b
function solve3(A, b) {
  const [a, c, d, e, f, g, h, i, j] = A, x = b[0], y = b[1], z = b[2];
  const D = a * (f * j - g * i) - c * (e * j - g * h) + d * (e * i - f * h);
  b[0] = (x * (f * j - g * i) - c * (y * j - g * z) + d * (y * i - f * z)) / D;
  b[1] = (a * (y * j - g * z) - x * (e * j - g * h) + d * (e * z - y * h)) / D;
  b[2] = (a * (f * z - y * i) - c * (e * z - y * h) + x * (e * i - f * h)) / D;
}
