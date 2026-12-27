// The K20A and everything around it, made one sample at a time: no recordings.
// Each cylinder fires on its own crank angle; the pulses ring the header, the long pipe and the
// silencer, the intake breathes half a stroke later, and VTEC opens both up.
// Self-contained so the same file runs as an audio worklet, in a script node, and in the tests.
const TAU = Math.PI * 2;
class Svf {                                                               // two-pole filter that can be swept safely
  constructor(sr) { this.k = Math.PI / sr; this.x = this.y = 0; this.set(1000, .7); }
  set(f, q) { const g = Math.tan(Math.min(f * this.k, 1.4)); this.r = 1 / q; this.a = 1 / (1 + g * (g + this.r)); this.b = g * this.a; this.c = g * this.b; return this; }
  run(v) { const d = v - this.y, p = this.a * this.x + this.b * d, l = this.y + this.b * this.x + this.c * d; this.x = 2 * p - this.x; this.y = 2 * l - this.y; this.bp = p * this.r; this.lp = l; return l; }
  hp(v) { this.run(v); return v - this.bp - this.lp; }
}
class Pipe {                                                              // open-ended pipe: the reflection comes back upside down and duller
  constructor(sr, max) { this.b = new Float32Array(Math.ceil(sr * max) + 4); this.i = 0; this.z = 0; this.sr = sr; }
  set(t, g, damp) { this.d = Math.min(this.b.length - 3, t * this.sr); this.g = g; this.k = damp; return this; }
  run(x) { const n = this.b.length; let p = this.i - this.d; if (p < 0) p += n; const j = p | 0, f = p - j, a = this.b[j], c = this.b[j + 1 === n ? 0 : j + 1]; this.z += (a + (c - a) * f - this.z) * this.k; const y = x - this.g * this.z; this.b[this.i] = y; if (++this.i === n) this.i = 0; return y; }
}
// Rubber on the limit. Patches of tread catch and let go about a thousand times a second; no two of them agree, each one
// drifts, dies away and comes back within a tenth of a second, and a second bunch rings a little under an octave higher.
// Fitted by measurement to recordings of real skids (see README), not copied from them. One of these for each side of the car.
const BUNCH = [[694, .42], [772, .62], [866, .74], [921, 1.15], [1012, 1.05], [1064, .86], [1148, .5], [1392, .58], [1476, .36], [1793, .74], [1862, .95], [1985, .62], [2107, .6], [2236, .42]], PATCHES = BUNCH.length;
class Rubber {
  constructor(sr, detune, seed) { this.sr = sr; this.seed = seed; this.f = BUNCH.map(([f], i) => f * detune * (1 + .012 * Math.sin(i * 7 + seed))); this.on = 0; for (const k of ['ph', 'inc', 'jit', 'dev', 'env', 'amp', 'lev']) this[k] = new Float64Array(PATCHES); this.jit.fill(1); this.env.fill(.3); this.hp = new Svf(sr).set(640, .72); this.lp = new Svf(sr).set(2350, .62); this.lp2 = new Svf(sr).set(2700, .75); this.hiss = new Svf(sr).set(1250, .8); this.beat = 0; this.bt = 0; this.bump = 0; }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) | 0; return this.seed / 2147483648; }
  // every 16 samples. q: how hard it cries, 0 to 1; long: 0 sliding sideways, 1 locked or spinning; load: 1 = a wheel's normal share
  tune(q, long, load, dt) {
    this.on = q; if (q < .003) return; const kd = dt / .055, kg = dt / .062, sd = Math.sqrt(6 * kd), sg = Math.sqrt(6 * kg), pitch = (1.045 - .10 * long) * (1 - .05 * (load - 1)) * (.94 + .09 * Math.sqrt(q)); this.bt += dt * (6.4 + 1.5 * this.beat); if (this.bt > 1) { this.bt -= 1; this.beat = this.rnd(); }
    const up = .46 + .38 * q + .3 * Math.sin(this.bt * TAU) * (.4 + .6 * q) - .22 * long, low = 1 - .12 * q;
    for (let i = 0; i < PATCHES; i++) { this.dev[i] += -this.dev[i] * kd + sd * this.rnd(); this.env[i] += -this.env[i] * kg + sg * this.rnd(); const e = Math.max(0, .62 + .55 * this.env[i]); this.inc[i] = this.f[i] * pitch * (1 + .021 * this.dev[i] + (i > 8 ? .008 * this.dev[i - 7] : 0)) / this.sr; this.lev[i] = BUNCH[i][1] * e * (i < 7 ? low : i < 9 ? .8 * up : up) * (i === 0 || i === 1 ? .55 + 1.1 * long : 1); }
    if (this.rnd() > .9993 - .0006 * q) this.bump = .5 + .5 * Math.abs(this.rnd()); this.bump *= .93; this.long = long;
  }
  run() {
    const q = this.on, w = this.rnd(); let y = 0; for (let i = 0; i < PATCHES; i++) { let p = this.ph[i] + this.inc[i] * this.jit[i]; if (p >= 1) { p -= 1; this.jit[i] = 1 + this.rnd() * .11; } this.ph[i] = p; this.amp[i] += (this.lev[i] - this.amp[i]) * .004; const s = Math.sin(p * TAU); y += this.amp[i] * (s + .22 * s * s); }
    this.hiss.run(w); y += this.hiss.bp * (1.5 + 1.7 * this.long + 6 * this.bump); return this.lp2.run(this.lp.run(this.hp.hp(y))) * q;
  }
}
export class EngineSynth {
  constructor(sr) {
    this.sr = sr; this.t = { rpm: 0, load: 0, thr: 0, vtec: 0, on: 0, cut: 0, crank: 0, v: 0, sqL: 0, sqR: 0, lock: 0, bear: 1, scrub: 0, abs: 0, scrape: 0, boost: 0, gear: 0, cabin: 1, front: 0, vol: 1, intake: .35, exhaust: .3, rasp: 0, depth: 0, whine: 0, turbo: 0, strip: 0, lope: 0, horn: 0 };
    this.p = { ...this.t, vol: 0 }; this.n = 0; this.cyc = 0; this.q = 0; this.seed = 12345; this.e1 = this.e2 = this.i1 = this.i2 = this.m1 = 0; this.nz = 0; this.half = 0; this.ev = { grind: 0, clunk: 0, hit: 0, bov: 0, click: 0, pop: 0, tick: 0, tock: 0, chime: 0, key: 0 }; this.ph = new Float64Array(14); this.dcX = this.dcY = 0; this.wob = 0; this.wt = 0; this.car = [1, .9, 1.07, .95];
    const S = () => new Svf(sr); this.header = new Pipe(sr, .012); this.main = new Pipe(sr, .03); this.f = { muf: S(), muf2: S(), tail: S(), body: S(), i1: S(), i2: S(), i3: S(), cab: S(), cab2: S(), boom: S(), mech: S(), road: S(), road2: S(), wL: S(), wR: S(), gr: S(), sc1: S(), sc2: S(), bov: S(), st: S(), rel: S(), key: S(), horn: S() };
    this.rub = [new Rubber(sr, 1, 4711), new Rubber(sr, 1.037, 90210)]; this.mL = this.mR = this.pump = 0; this.gate = 1; this.k = 1 / 120 / sr; this.control();
  }
  set(o) { for (const k in o) if (k in this.t) this.t[k] = o[k]; else if (k === 'ev') for (const e of o.ev) this.ev[e] = 1; }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) | 0; return this.seed / 2147483648; }
  // every 16 samples: ease the inputs, retune the filters
  control() {
    const p = this.p, t = this.t, sr = this.sr, dt = 16 / sr, f = this.f, ease = (k, tau) => { p[k] += (t[k] - p[k]) * (1 - Math.exp(-dt / tau)); };
    ease('rpm', .016); ease('load', .012); ease('thr', .015); ease('vtec', .02); ease('v', .08); ease('sqL', t.sqL > p.sqL ? .035 : .06); ease('sqR', t.sqR > p.sqR ? .035 : .06); ease('lock', .05); ease('bear', .08); ease('scrub', .06); ease('abs', .04); this.pump += dt * (9.5 + 2.5 * this.wob); if (this.pump > 1) this.pump -= 1; const chirp = 1 - p.abs * (.12 + .74 * (this.pump > .46 ? 1 : 0)); ease('scrape', .03); ease('boost', .05); ease('cabin', .12); ease('front', .12); ease('vol', .05); ease('horn', .012); for (const k of ['intake', 'exhaust', 'rasp', 'depth', 'whine', 'turbo', 'strip', 'lope']) p[k] = t[k]; p.on = t.on; p.cut = t.cut; p.crank = t.crank; p.gear = t.gear;
    const r = Math.max(60, p.rpm), hi = p.vtec, X = Math.min(1.4, p.exhaust), tau = v => Math.exp(-1 / (v * sr));
    this.kd = tau(Math.min(.0034, .0009 + 4.2 / r) * (1 - .22 * hi)); this.ka = tau(.00030 - .00013 * hi - .00006 * p.rasp); this.ki = tau(Math.min(.004, .0011 + 4 / r)); this.kj = tau(.00042 - .00018 * hi); this.km = tau(.0007); this.kn = tau(.0021);
    this.header.set(2 * (.92 - .16 * p.rasp) / 560, .38 + .08 * p.rasp, .50 + .2 * p.rasp); this.main.set(2 * 2.7 / 470, .42 + .06 * p.depth, .30);
    const open = 430 + 560 * X + 1500 * Math.max(0, X - .45) + 480 * hi * X + p.load * 240; f.muf.set(open, .62); f.muf2.set(open * 1.5, .6); f.tail.set(1500 + 700 * p.rasp, .8); f.body.set(96 - 14 * p.depth, 1.5);
    f.i1.set(238, 2.3); f.i2.set(505 + 45 * hi, 2.9 - .6 * p.intake); f.i3.set(1080, 1.7); f.cab.set(660 + 330 * p.strip + 240 * X, .66); f.cab2.set(1700 + 900 * p.strip + 500 * p.intake, .66); this.trim = .92 / (1 + .75 * Math.max(0, X - .3) + .22 * Math.max(0, p.intake - .35)); f.boom.set(112, 2.2); f.mech.set(3300, .8);
    f.road.set(150 + p.v * 3.2, .7); f.road2.set(640, .9); f.wL.set(520 + p.v * 15, .75); f.wR.set(560 + p.v * 14, .75); f.gr.set(2300, 1.6); f.sc1.set(1630, 9); f.sc2.set(2870, 11); f.bov.set(900 + 2600 * this.ev.bov, 1.2); f.st.set(720, 1.5); f.rel.set(this.ev.tick > this.ev.tock ? 2650 : 1900, 7); f.key.set(3900, 5); f.horn.set(2300, .8);
    this.flow = Math.pow(Math.min(1.25, r / 7800), .75); this.idle = Math.max(0, 1 - r / 2200); this.quiet = p.on ? 0 : 1;
    const E = this.ev; for (const [k, s] of [['grind', .16], ['clunk', .03], ['hit', .11], ['bov', .16], ['click', .008], ['pop', .02], ['tick', .0045], ['tock', .0055], ['chime', .26], ['key', .016]]) E[k] = E[k] > 1e-4 ? E[k] * Math.exp(-dt / s) : 0;
    this.gate += (chirp - this.gate) * .045; this.rub[0].tune(p.sqL * this.gate, p.lock, p.bear, dt); this.rub[1].tune(p.sqR * this.gate, p.lock, p.bear, dt);
    this.wt -= dt; if (this.wt < 0) { this.wt = .04 + (this.rnd() + 1) * .05; this.wob = this.rnd(); }
    this.over = p.on && !p.cut && p.thr < .06 && p.rpm > 2900 && p.load < .12 ? Math.min(1, (p.rpm - 2900) / 2200) * Math.max(0, X - .22) * (1 + p.rasp) : 0;
  }
  fire(c) {
    const p = this.p, u = p.rasp * .09; let s = p.on ? .12 + .88 * Math.pow(p.load, .85) : .05; if (p.cut) s *= .05; if (this.over && this.rnd() > 1 - this.over * .55) { s += .22 + Math.abs(this.rnd()) * .62 * this.over; this.ev.pop = 1; }
    s *= (this.car[c] + (c & 1 ? -u : u)) * (1 + this.rnd() * (.045 + this.idle * (.10 + .9 * p.lope))) * (1 + .34 * p.vtec) * (.72 + .28 * this.flow); this.e1 += s; this.e2 += s; this.nz = Math.min(2, this.nz + s * (.5 + .4 * p.vtec));
  }
  breathe() { const p = this.p, s = (p.on ? .10 + .9 * Math.pow(p.thr, .7) * (.35 + .65 * p.load) : .03) * this.flow * (1 + 1.25 * p.vtec) * (1 + this.rnd() * .05); this.i1 += s; this.i2 += s; }
  render(L, R, n) {
    const f = this.f, ph = this.ph, sr = this.sr, E = this.ev; let p = this.p;
    for (let i = 0; i < n; i++) {
      if (!(this.n++ & 15)) this.control(); this.cyc += p.rpm * this.k; if (this.cyc >= 1) this.cyc -= 1; const c4 = this.cyc * 4, q = c4 | 0; if (q !== this.q) { this.q = q; if (p.rpm > 40) this.fire(q); this.half = 0; } if (!this.half && c4 - q > .47) { this.half = 1; if (p.rpm > 40) this.breathe(); } const tick = ((c4 * 2) | 0) !== this.tk; if (tick) { this.tk = (c4 * 2) | 0; this.m1 = 1 + this.rnd() * .4; }
      this.e1 *= this.kd; this.e2 *= this.ka; this.i1 *= this.ki; this.i2 *= this.kj; this.nz *= this.kn; this.m1 *= this.km; const w = this.rnd(), w2 = this.rnd();
      // exhaust
      const x = this.main.run(this.header.run(this.e1 - this.e2 + w * this.nz * .16)); let ex = f.muf2.run(f.muf.run(x)); f.tail.run(x); f.body.run(x); ex = ex * 1.05 + f.tail.bp * (.10 + .55 * p.rasp) * p.exhaust + f.body.bp * (.55 + .8 * p.depth); ex *= .42 + .95 * p.exhaust;
      // intake
      const y = -(this.i1 - this.i2) + w2 * this.i1 * .22; f.i1.run(y); f.i2.run(y); f.i3.run(y); const inn = (f.i1.bp * 1.15 + f.i2.bp * (.95 + .9 * p.vtec) + f.i3.bp * (.35 + .8 * p.vtec * p.intake) + y * .10) * (.55 + 1.35 * p.intake);
      f.mech.run(w * this.m1); const mech = f.mech.bp * .055 * Math.min(1.2, p.rpm / 6000);
      // blowers, reverse gear, starter
      let extra = 0; if (p.whine || p.turbo) { ph[0] += p.whine ? p.rpm * 13.4 / 60 / sr : (1700 + 5200 * p.boost + p.rpm * .12) / sr; if (ph[0] > 1) ph[0] -= 1; extra += Math.sin(ph[0] * TAU) * (p.whine ? p.whine * .055 * (p.rpm / 8000) ** 1.5 * (.35 + .65 * p.load) : p.turbo * .034 * Math.min(1, p.boost * 1.6) ** 1.5); }
      if (E.bov) { f.bov.run(w); extra += f.bov.bp * E.bov * .55 * p.turbo; }
      if (p.gear < 0) { ph[1] += Math.abs(p.v) * 68 / sr; if (ph[1] > 1) ph[1] -= 1; extra += (Math.sin(ph[1] * TAU) + .5 * Math.sin(ph[1] * 2 * TAU)) * .045 * Math.min(1, Math.abs(p.v) / 1.2); }
      if (p.crank) { ph[2] += (190 + 40 * Math.sin(c4 * TAU)) / sr; if (ph[2] > 1) ph[2] -= 1; f.st.run((ph[2] - .5) + w * .3); extra += f.st.bp * .34 * (.55 + .45 * Math.sin(c4 * TAU)); }
      // road, wind, tyres, metal
      const sp = p.v / 30, a = Math.abs(sp); f.road.run(w); f.road2.run(w2); const road = (f.road.lp * .34 + f.road2.bp * .085) * Math.min(1.6, a ** 1.15) * (.5 + .5 * p.cabin + .7 * p.strip * p.cabin), wind = Math.min(2.2, a * a) * .085; f.wL.run(w); f.wR.run(w2);
      let sqL = p.sqL > .003 ? this.rub[0].run() : 0, sqR = p.sqR > .003 ? this.rub[1].run() : 0; if (sqL || sqR || this.mL || this.mR) { const x = sqL, k = .3 + .25 * p.cabin; sqL = sqL * .8 + sqR * k; sqR = sqR * .8 + x * k; this.mL += (sqL - this.mL) * .19; this.mR += (sqR - this.mR) * .19; if (Math.abs(this.mL) + Math.abs(this.mR) < 1e-7) this.mL = this.mR = 0; sqL += (this.mL * 1.05 - sqL) * p.cabin; sqR += (this.mR * 1.05 - sqR) * p.cabin; }
      const scrub = f.road2.bp * .11 * p.scrub * (1 - .3 * p.cabin);
      let hit = 0; if (E.grind) { ph[5] += 78 / sr; if (ph[5] > 1) ph[5] -= 1; f.gr.run(w * (ph[5] < .42 ? 1 : .12)); hit += f.gr.bp * E.grind * .75; } if (p.scrape > .004 || E.hit) { f.sc1.run(w); f.sc2.run(w2); hit += (f.sc1.bp * .8 + f.sc2.bp * .55 + w * .05) * p.scrape * .8; }
      if (E.clunk || E.hit) { ph[6] += (E.hit ? 58 : 128) / sr; if (ph[6] > 1) ph[6] -= 1; hit += Math.sin(ph[6] * TAU) * (E.clunk * .20 + E.hit * .75) + w * E.hit * E.hit * .3; } if (E.click) hit += w * E.click * .16;
      // switchgear: indicator relay, key barrel, warning chime, the pair of horns behind the bumper
      let sw = 0; if (E.tick || E.tock) { f.rel.run(w * (E.tick + E.tock)); sw += f.rel.bp * .78; } if (E.key) { f.key.run(w * E.key); sw += f.key.bp * .5; } if (E.chime) { ph[7] += 1046 / sr; if (ph[7] > 1) ph[7] -= 1; ph[8] += 2093 / sr; if (ph[8] > 1) ph[8] -= 1; sw += (Math.sin(ph[7] * TAU) + .28 * Math.sin(ph[8] * TAU)) * E.chime * .1; }
      if (p.horn > .002) { ph[9] += 418 / sr; if (ph[9] > 1) ph[9] -= 1; ph[10] += 512 / sr; if (ph[10] > 1) ph[10] -= 1; f.horn.run(Math.tanh(3 * Math.sin(ph[9] * TAU)) + Math.tanh(3 * Math.sin(ph[10] * TAU))); hit += f.horn.lp * p.horn * .15 * (1 - .45 * p.cabin); }
      // where you are sitting
      const C = p.cabin, F = p.front, raw = ex * (1 - .55 * F) + inn * (.42 + .58 * F) + mech * (.35 + .65 * F); f.cab.run(ex); f.cab2.run(inn * .8 + mech * .5 + extra * .6); f.boom.run(ex); const inside = f.cab.lp * 1.0 + f.boom.bp * .30 + f.cab2.lp * (1.05 + .3 * p.strip) + ex * (.07 + .13 * p.strip);
      const dcI = raw * (1 - C) + inside * C + (1 - C) * extra; this.dcY = dcI - this.dcX + .9972 * this.dcY; this.dcX = dcI; const eng = this.dcY * this.trim, m = eng + .10 * Math.tanh(eng * 7) + road + scrub + hit + sw * (.3 + .7 * C), g = p.vol, k = (1 - .45 * C) * wind;
      const l = m + f.wL.bp * k + sqL * .105, o = m + f.wR.bp * k + sqR * .105; L[i] = Math.tanh(l * 1.15) * .86 * g; R[i] = Math.tanh(o * 1.15) * .86 * g;
    }
  }
}
if (typeof registerProcessor === 'function') registerProcessor('cl7', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new EngineSynth(sampleRate); this.port.onmessage = e => this.s.set(e.data); }
  process(_, [o]) { const l = o[0], r = o[1] || (this.r ||= new Float32Array(l.length)); this.s.render(l, r, l.length); return true; }
});
