// Turns the factory car plus the chosen parts into one flat set of numbers.
import { CAR, tyreRadius } from '../data/car.js';
import { PARTS, TUNE, optionOf, stockBuild } from '../data/parts.js';

export const G = 9.81;
export const RPM = 60 / (2 * Math.PI);
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// Wide-open-throttle crank torque on each cam, N·m, [rpm, low cam, high cam].
// Fixed points: 206 N·m at 6,000 rpm and 220 PS (193.4 N·m) at 8,000 rpm. The rest is
// the usual K20A shape: a flat low-cam plateau that fades after 5,500 rpm, and a high
// cam that is weak down low and carries to the limiter.
const WOT = [
  [0, 55, 40], [500, 95, 55], [800, 122, 70], [1000, 134, 80], [1500, 150, 97], [2000, 159, 110],
  [2500, 166, 121], [3000, 172, 132], [3500, 177, 143], [4000, 181, 154], [4500, 184, 165],
  [5000, 185, 178], [5500, 182, 193], [6000, 175, 206], [6500, 163, 205.5], [7000, 148, 204],
  [7500, 132, 200], [8000, 115, 193.4], [8400, 101, 183], [8800, 88, 171], [9200, 75, 154],
  [9600, 62, 134], [10000, 50, 112],
];
const DR = 100, N = 101;

function curve(k) {
  const a = new Float64Array(N);
  for (let i = 0, j = 1; i < N; i++) {
    const r = i * DR;
    while (j < WOT.length - 1 && r > WOT[j][0]) j++;
    const p = WOT[j - 1], q = WOT[j], t = (r - p[0]) / (q[0] - p[0]);
    a[i] = p[k] + (q[k] - p[k]) * t;
  }
  return a;
}

export function buildSpec(build = stockBuild()) {
  const s = {
    mass: CAR.mass, frontShare: CAR.frontShare, cgHeight: CAR.cgHeight, yawInertia: CAR.yawInertia,
    engine: {
      dr: DR, low: curve(1), high: curve(2), vtec: CAR.vtecRpm, limiter: CAR.limiter, safeRpm: 8600,
      idle: CAR.idle, inertia: .142, disp: CAR.displacement, lope: 0, boost: null, tunable: false,
    },
    gears: CAR.gears.slice(), reverse: CAR.reverse, final: CAR.final, eta: .93,
    // pedal travel: `free` is where the plate lets go, `full` is where it holds everything
    clutch: { cap: 380, pow: 3, free: .62, full: .20, heatCap: 800, hot: 260 },
    lsd: { tbr: 2.3, coast: 2.3, preload: 8 },
    tyre: { mu: 1.0, w: CAR.tyre.w, alphaP: .158, kappaP: .11, loadSens: .10, crr: .0115 },
    wheelInertia: 1.0, rim: CAR.wheel.r, rimWidth: CAR.wheel.w,
    brake: { torque: 6300, bias: .74, fade: 420, heatF: 6500, heatR: 3800, cool: 1 },
    susp: { kF: 25500, kR: 24500, arbF: 27000, arbR: 17000, zeta: .32, drop: 0, camF: -.4, camR: -1.0, adjustable: false },
    aero: { cd: CAR.cd, area: CAR.area, clF: -.03, clR: -.05 },    // cl > 0 pushes the car down
    steer: { ratio: CAR.steerRatio, lock: CAR.steerLock },
    shiftTime: .32, speedLimit: CAR.topSpeedLimiter,
    sound: { intake: .35, exhaust: .3, rasp: 0, depth: 0, whine: 0, turbo: 0, cabin: 0 },
  };
  for (const p of PARTS) optionOf(build, p.id).fx?.(s);
  for (const t of TUNE) if (build.parts[t.needs[0]] === t.needs[1]) t.fx(s, build.tune[t.id] ?? t.def);
  if (build.parts.base === 'k24') s.engine.limiter = Math.min(s.engine.limiter, 8300);

  // numbers the solver wants
  const total = s.mass + CAR.driver;
  s.m = total;
  const wf = (s.mass * s.frontShare + CAR.driver * .52) / total;
  s.wf = wf;
  s.L = CAR.wheelbase; s.a = s.L * (1 - wf); s.b = s.L * wf;   // cg to front / rear axle
  s.tF = CAR.trackF; s.tR = CAR.trackR;
  s.tyre.R = tyreRadius(s.tyre.w, s.rim === 18 ? 40 : 45, s.rim) * .988;
  s.Izz = s.yawInertia * total / (CAR.mass + CAR.driver);
  s.CdA = s.aero.cd * s.aero.area;
  // a little static camber helps in corners, too much costs straight-line grip
  const cam = c => { const d = Math.abs(c); return { lat: 1 + .030 * Math.min(d, 2.5) - .02 * Math.max(0, d - 3), lon: 1 - .006 * d * d }; };
  s.camF = cam(s.susp.camF); s.camR = cam(s.susp.camR);
  if (s.engine.boost?.type === 'sc') s.engine.boost.rpm = s.engine.limiter;
  return s;
}

// Crank torque at full throttle, N·m. `boost` in bar; leave it out for steady state.
export function wotTorque(E, rpm, high, boost) {
  const x = clamp(rpm / E.dr, 0, E.low.length - 1.001), i = x | 0, f = x - i, a = high ? E.high : E.low;
  let t = a[i] + (a[i + 1] - a[i]) * f;
  const B = E.boost;
  if (B) t *= 1 + B.gain * (boost ?? steadyBoost(E, rpm));
  return t;
}
export function steadyBoost(E, rpm) {
  const B = E.boost; if (!B) return 0;
  if (B.type === 'sc') { const x = clamp(rpm / B.rpm, 0, 1.05); return B.max * x * x; }
  return B.max / (1 + Math.exp(-(rpm - B.spool) / 330));
}
export const friction = rpm => 8 + .0042 * rpm + 2.2e-7 * rpm * rpm;

// Power and torque against rpm, for the dyno sheet
export function dyno(spec, step = 100) {
  const E = spec.engine, out = [];
  for (let r = 1000; r <= E.limiter + 1; r += step) {
    const t = wotTorque(E, r, r >= E.vtec);
    out.push({ rpm: r, nm: t, ps: t * r / RPM / 735.49875 });
  }
  let pk = out[0], tk = out[0];
  for (const p of out) { if (p.ps > pk.ps) pk = p; if (p.nm > tk.nm) tk = p; }
  return { points: out, power: pk, torque: tk };
}
