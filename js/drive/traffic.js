// Everyone else on Route 9. They hold a lane, keep their distance, pull out round slow cars, drift back to the left
// and move over before their lane runs out; nobody races you. Distances along the road (s) and across it only: no DOM, no three.js.
import { clamp } from '../sim/spec.js';
import { LW } from '../world/maps.js';

// length, width, mass, km/h over or under the limit, the most it will do, how common. Heavy vehicles stay out of the lane by the median
export const KINDS = {
  taxi: { len: 4.6, wid: 1.70, m: 1500, over: 4, top: 115, n: 3 }, greentaxi: { len: 4.6, wid: 1.70, m: 1500, over: 3, top: 110, n: 4 }, saloon: { len: 4.6, wid: 1.78, m: 1500, over: 5, top: 122, n: 9 }, van: { len: 4.8, wid: 1.72, m: 1900, over: -4, top: 96, n: 4 },
  minibus: { len: 7.0, wid: 2.05, m: 4200, over: 0, top: 80, n: 2 }, bus: { len: 11.4, wid: 2.5, m: 14000, over: -4, top: 70, n: 2, big: true }, lorry: { len: 8.2, wid: 2.35, m: 9000, over: -6, top: 70, n: 3, big: true }, truck: { len: 15.8, wid: 2.5, m: 26000, over: -8, top: 70, n: 2, big: true },
};
const AHEAD = 760, BEHIND = -260, SAME = 12, OPP = 12;

export class Traffic {
  // world: road, count(s, ours) lanes, gapAt(s) width of the median, limAt(s) km/h
  constructor({ road, count, gapAt, limAt }, seed = 5) {
    Object.assign(this, { road, count, gapAt, limAt }); this.cars = []; let q = seed; this.rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const deck = Object.entries(KINDS).flatMap(([k, o]) => Array(o.n).fill(k)); for (let i = 0; i < SAME + OPP; i++) { const kind = deck[Math.floor(this.rnd() * deck.length)]; this.cars.push({ id: i, kind, ...KINDS[kind], dir: i < SAME ? 1 : -1, shade: this.rnd(), mood: this.rnd() * 8 - 4, look: i * .02, s: 0, d: 0, x: 0, lane: 0, u: 0, wait: 0, out: 0, end: 1e9, bump: 0 }); }
    this.reset(0);
  }
  gap(a, b) { return this.road.gap(a, b); }
  // lanes are counted from the median outwards, on both sides; x is the distance from the median's edge
  put(c, lane) { c.lane = lane; c.x = (lane + .5) * LW; this.side(c); }
  side(c) { c.d = c.dir > 0 ? -c.x : this.gapAt(c.s) + c.x; }
  pace(c) { const n = this.count(c.s, c.dir > 0); return Math.min(c.top, this.limAt(c.s) + c.over + c.mood + (n > 1 ? (n - 1) / 2 - c.lane : 0) * 5) / 3.6; }
  // which lanes this one would use where there are n of them
  pick(c, n) { const from = c.big && n > 2 ? 1 : 0; return from + Math.floor(this.rnd() * (n - from)); }
  // clear road for a standing start, everybody else spread out ahead and well behind
  reset(s) {
    this.cars.forEach((c, i) => { const own = c.dir > 0, k = own ? i / SAME : (i - SAME) / OPP; c.s = s + (own ? 165 + k * (AHEAD - 190) : BEHIND + k * (AHEAD - BEHIND)) + this.rnd() * 22; const n = this.count(c.s, own); this.put(c, c.big && n > 2 ? 1 + i % (n - 1) : i % n); c.u = this.pace(c); c.wait = c.out = c.bump = 0; c.end = 1e9; });
  }
  // me: { s, d, u, len, wid }
  step(dt, me) {
    for (const c of this.cars) {
      const own = c.dir > 0; let near = 1e9, vn = 0; c.want = this.pace(c);
      for (const o of own ? [...this.cars, me] : this.cars) { if (o === c || (o.dir ?? 1) !== c.dir || Math.abs(o.d - c.d) > (o.wid + c.wid) / 2 + .15 && o.lane !== c.lane) continue; const g = this.gap(c.s, o.s) * c.dir - (o.len + c.len) / 2; if (g > -2 && g < near) { near = g; vn = o.u; } }
      // where two lanes become one, everybody leaves a space for the car alongside
      for (const o of this.cars) { if (o === c || o.dir !== c.dir) continue; const giving = o.lane === c.lane + 1 && o.end < 130, joining = o.lane === c.lane - 1 && c.end < 130; if (!giving && !joining) continue; const x = this.gap(c.s, o.s) * c.dir, g = x - (o.len + c.len) / 2; if (x > (joining ? 0 : 3) && x < 60 && Math.max(4, g + 4) < near) { near = Math.max(4, g + 4); vn = o.u; } }
      // look for the end of the lane now and then: over in good time, or wait there for a gap
      if ((c.look -= dt) <= 0) { c.look = .3; c.end = 1e9; for (let x = 0; x <= 240; x += 20) if (c.lane >= this.count(c.s + x * c.dir, own)) { c.end = x; break; } }
      if (c.end < 1e9 && c.lane > 0) { if (c.end === 0 && c.u > 9 || this.free(c, c.lane - 1, me)) { c.lane--; c.end = 1e9; c.look = 0; c.out = 4; } else if (c.end - 12 < near) { near = Math.max(.5, c.end - 12); vn = Math.min(vn, c.u * .5); } }
      // intelligent-driver model: free road, headway, closing speed
      const a = c.big ? .8 : 1.5, b = 2.4, want = 2.5 + c.u * 1.25 + c.u * (c.u - vn) / (2 * Math.sqrt(a * b)), g = Math.max(.5, near), acc = a * (1 - (c.u / c.want) ** 4 - (near < 1e8 ? (Math.max(0, want) / g) ** 2 : 0)); c.a = clamp(acc, near < 1e8 ? -7.5 : -1.6, a); c.u = Math.max(0, c.u + c.a * dt); c.s += c.u * c.dir * dt; c.bump = Math.max(0, c.bump - dt); c.out = Math.max(0, c.out - dt);
      // stuck behind somebody slow: pull out. Nobody to pass: back towards the left
      const n = this.count(c.s, own); c.wait = near < 45 && vn < c.want - 2 ? c.wait + dt : 0;
      if (c.wait > 1.6 && !c.out) for (const k of [c.lane - 1, c.lane + 1]) if (k >= (c.big && n > 2 ? 1 : 0) && k < n && this.lasts(c, k) && this.free(c, k, me)) { c.lane = k; c.out = 6; c.wait = 0; break; }
      if (!c.out && near > 90 && c.lane < n - 1 && this.rnd() < dt * .06 && this.lasts(c, c.lane + 1) && this.free(c, c.lane + 1, me)) { c.lane++; c.out = 8; }
      const to = (c.lane + .5) * LW - c.x, v = clamp(to, -1.15, 1.15) * Math.min(1, c.u / 4); c.x += clamp(v * dt, -Math.abs(to), Math.abs(to)); c.dd = -v * c.dir; this.side(c);
      // out of sight: come back at the other end of the stretch
      const x = this.gap(me.s, c.s); if (x < BEHIND - 40 || x > AHEAD + 60) for (let t = 0; t < 6; t++) { const front = !own || me.u > c.want - 1, s = me.s + (front ? AHEAD - this.rnd() * 140 : BEHIND + this.rnd() * 60), k = this.pick(c, this.count(s, own)), d = own ? -(k + .5) * LW : this.gapAt(s) + (k + .5) * LW; if (this.cars.every(o => o === c || o.dir !== c.dir || Math.abs(this.gap(o.s, s)) > 34 || Math.abs(o.d - d) > 2 && o.lane !== k)) { c.s = s; this.put(c, k); c.u = this.pace(c); c.end = 1e9; c.look = 0; break; } }
    }
  }
  // is there room for the player at distance d across the road?
  clear(me, d) { for (const o of this.cars) { if (o.dir < 0 || Math.abs(o.d - d) > 2.3) continue; const x = this.gap(me.s, o.s), q = (o.len + me.len) / 2; if (x >= 0 ? x - q < 5 + Math.max(0, me.u - o.u) * 2 : -x - q < 8 + Math.max(0, o.u - me.u) * 4) return false; } return true; }
  lasts(c, k) { return k < this.count(c.s + 180 * c.dir, c.dir > 0); }
  free(c, k, me) { const d = c.dir > 0 ? -(k + .5) * LW : this.gapAt(c.s) + (k + .5) * LW; for (const o of [...this.cars, me]) { if (o === c || (o.dir ?? 1) !== c.dir || Math.abs(o.d - d) > 2.2 && o.lane !== k) continue; const x = this.gap(c.s, o.s) * c.dir, q = (o.len + c.len) / 2; if (x >= 0 ? x - q < 24 + Math.max(0, c.u - o.u) * 3 : -x - q < 10 + Math.max(0, o.u - c.u) * 3.5) return false; } return true; }
}
