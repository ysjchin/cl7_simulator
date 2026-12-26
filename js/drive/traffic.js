// Everyone else on the expressway. They hold a lane, keep their distance and pull out round slow cars;
// nobody races you. Distances along the road (s) and across it (d) only: no DOM, no three.js.
import { clamp } from '../sim/spec.js';

// length, width, mass, usual speed (km/h), how common
export const KINDS = {
  taxi: { len: 4.6, wid: 1.70, m: 1500, v: 84, n: 5 }, saloon: { len: 4.6, wid: 1.78, m: 1500, v: 86, n: 6 }, van: { len: 4.8, wid: 1.72, m: 1900, v: 78, n: 4 },
  minibus: { len: 7.0, wid: 2.05, m: 4200, v: 80, n: 2 }, bus: { len: 11.4, wid: 2.5, m: 14000, v: 70, n: 1 }, lorry: { len: 8.2, wid: 2.35, m: 9000, v: 70, n: 2 },
};
const AHEAD = 760, BEHIND = -260, SAME = 12, OPP = 12;
const gapTo = (a, b, len) => { let x = (b - a) % len; if (x > len / 2) x -= len; if (x < -len / 2) x += len; return x; };

export class Traffic {
  constructor({ road, lanes, twoWay }, seed = 5) {
    this.road = road; this.lanes = lanes; this.other = twoWay.lanes; this.cars = []; let q = seed; this.rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const deck = Object.entries(KINDS).flatMap(([k, o]) => Array(o.n).fill(k)); for (let i = 0; i < SAME + OPP; i++) { const kind = deck[Math.floor(this.rnd() * deck.length)]; this.cars.push({ id: i, kind, ...KINDS[kind], dir: i < SAME ? 1 : -1, shade: this.rnd(), s: 0, d: 0, u: 0, wait: 0, out: 0 }); }
    this.reset(0, lanes[1]);
  }
  gap(a, b) { return gapTo(a, b, this.road.length); }
  // clear road for a standing start, everybody else spread out ahead and well behind
  reset(s, d) {
    this.cars.forEach((c, i) => { const own = c.dir > 0, L = own ? this.lanes : this.other; let lane = i % 3; const big = c.kind === 'bus' || c.kind === 'lorry'; if (big && lane === 2) lane = 0; c.lane = lane; c.d = L[lane]; c.want = (c.v + (own ? lane : 2 - lane) * 5 + this.rnd() * 6 - 3) / 3.6; c.u = c.want; const k = own ? i / SAME : (i - SAME) / OPP; c.s = s + (own ? 165 + k * (AHEAD - 190) : BEHIND + k * (AHEAD - BEHIND)) + this.rnd() * 22; c.wait = c.out = 0; c.bump = 0; });
    void d;
  }
  // me: { s, d, u, len, wid }
  step(dt, me) {
    for (const c of this.cars) {
      const L = c.dir > 0 ? this.lanes : this.other; let near = 1e9, vn = 0;
      for (const o of c.dir > 0 ? [...this.cars, me] : this.cars) { if (o === c || (o.dir ?? 1) !== c.dir || Math.abs(o.d - c.d) > (o.wid + c.wid) / 2 + .15) continue; const g = this.gap(c.s, o.s) * c.dir - (o.len + c.len) / 2; if (g > -2 && g < near) { near = g; vn = o === me ? o.u : o.u; } }
      // intelligent-driver model: free road, headway, closing speed
      const a = 1.5, b = 2.4, want = 2.5 + c.u * 1.25 + c.u * (c.u - vn) / (2 * Math.sqrt(a * b)), g = Math.max(.5, near), acc = a * (1 - (c.u / c.want) ** 4 - (near < 1e8 ? (Math.max(0, want) / g) ** 2 : 0)); c.a = clamp(acc, -7.5, a); c.u = Math.max(0, c.u + c.a * dt); c.s += c.u * c.dir * dt; c.bump = Math.max(0, c.bump - dt);
      if (c.dir > 0) {
        c.wait = near < 45 && vn < c.want - 2 ? c.wait + dt : 0; c.out = Math.max(0, c.out - dt);
        if (c.wait > 1.6 && !c.out) for (const k of [c.lane + 1, c.lane - 1]) if (L[k] !== undefined && !((c.kind === 'bus' || c.kind === 'lorry') && k === 2) && this.free(c, L[k], me)) { c.lane = k; c.out = 6; c.wait = 0; break; }
      }
      const to = L[c.lane] - c.d; c.dd = clamp(to, -1.15, 1.15) * Math.min(1, c.u / 4); c.d += clamp(c.dd * dt, -Math.abs(to), Math.abs(to));
      // out of sight: come back at the other end of the stretch
      const x = this.gap(me.s, c.s); if (x < BEHIND - 40 || x > AHEAD + 60) { for (let t = 0; t < 6; t++) { const front = c.dir < 0 || me.u > c.want - 1, s = me.s + (front ? AHEAD - this.rnd() * 140 : BEHIND + this.rnd() * 60), k = Math.floor(this.rnd() * (c.kind === 'bus' || c.kind === 'lorry' ? 2 : 3)); if (this.cars.every(o => o === c || o.dir !== c.dir || Math.abs(this.gap(o.s, s)) > 34 || Math.abs(o.d - L[k]) > 2)) { c.s = s; c.lane = k; c.d = L[k]; c.u = c.want; break; } } }
    }
  }
  free(c, d, me) { for (const o of [...this.cars, me]) { if (o === c || (o.dir ?? 1) !== c.dir || Math.abs(o.d - d) > 2.2) continue; const x = this.gap(c.s, o.s), q = (o.len + c.len) / 2; if (x >= 0 ? x - q < 24 + Math.max(0, c.u - o.u) * 3 : -x - q < 10 + Math.max(0, o.u - c.u) * 3.5) return false; } return true; }
}
