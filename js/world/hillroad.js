// Route Twisk: a single carriageway up through the woods, a slope on one side and a drop on the other.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Corridor, ART, RAIL, RS, GALV, clamp, mix, patches } from './corridor.js';
import { smooth, tint } from './build.js';
import { LAND } from './maps.js';

const HALF = 3.95, FOOT = HALF + .42, [L0, L1] = ART.lane, W0 = .045, at = (a, b, t) => a + (b - a) * t, ZERO = [0, 0, 0];
// a plastic barrier filled with water, and the amber lamp on top of it
const BLOCK = (() => { const s = new THREE.Shape([[-.30, 0], [.30, 0], [.30, .18], [.13, .42], [.11, .92], [-.11, .92], [-.13, .42], [-.30, .18]].map(p => new THREE.Vector2(...p))); return tint(new THREE.ExtrudeGeometry(s, { depth: 1.26, bevelEnabled: false }).translate(0, 0, -.63).rotateY(Math.PI / 2), '#ffffff'); })(), LAMP = tint(new THREE.CylinderGeometry(.09, .09, .16, 10).rotateX(Math.PI / 2), '#ffb021');
export class HillRoad extends Corridor {
  constructor(map, opt) { super(map, { ahead: 760, behind: 230, ...opt }); this.density = 1.35; this.deep = 62; }
  prepare() {
    this.tall = .95; const m = this.map, R = m.road, n = R.n; this.noise = patches(21);
    // what lines each side: a slope that comes down to the kerb, a drop with a barrier, or level ground
    this.lines = [false, true].map(right => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) { const s = i * R.ds, h0 = m.column(s, 0, right)[1], h1 = m.column(s, 1, right)[1], h3 = m.column(s, 3, right)[1]; a[i] = m.bridge(s) ? 3 : h0 > this.tall ? 2 : Math.min(h0, h1, h3 * .5) < -.8 ? 1 : 0; } for (let i = 0; i < n;) { let j = i; while (j < n && a[j] === a[i]) j++; if (j - i < 6 && i > 0 && a[i] !== 3) a.fill(a[i - 1], i, j); i = j; } return a; });
    // lamps: through the villages, and at the sharp bends on the hill
    const bends = this.bends = []; for (let i = 0; i < n;) { if (Math.abs(R.K[i]) < 1 / 62) { i++; continue; } let j = i; const sg = Math.sign(R.K[i]); while (j < n && Math.abs(R.K[j]) > 1 / 75 && Math.sign(R.K[j]) === sg) j++; if (j - i > 8) bends.push([i * R.ds, j * R.ds, sg]); i = j + 1; }
    const L = [], town = s => { let k = 0; for (const right of [false, true]) for (let j = 0; j < 5; j++) if (m.column(s, j, right)[2] === LAND.town) k++; return k > 2; }; for (let s = 18; s < R.length - 10; s += 38) if (town(s)) L.push(s); for (const [a, b] of bends) { const c = Math.max(1, Math.round((b - a) / 34)); for (let j = 0; j < c; j++) { const s = a + (j + .5) / c * (b - a); if (!L.some(q => Math.abs(q - s) < 24)) L.push(s); } } L.sort((a, b) => a - b);
    this.L = L.map(s => { const i = Math.round(s / R.ds), right = this.lines[1][i] < 2 || this.lines[0][i] === 2; return { s, right, d: right ? 3.05 : -3.05 }; });
  }
  line(r, right) { return this.lines[right ? 1 : 0][r.i - (r.i & 1)]; }
  walled(r, right) { return this.line(r, right) === 2; }
  // sunlight broken by the trees on the sunny side
  shade(r, d, O = this.O) { if (this.night || !this.sun) return 1; const right = -r.tz * this.sun.x + r.tx * this.sun.z > 0, c = this.map.column(r.s, 1, right), wood = c[2] === LAND.wood ? 1 : .35, side = Math.abs(-r.tz * this.sun.x + r.tx * this.sun.z), x = r.x + O[0] - r.tz * d, z = r.z + O[2] + r.tx * d, k = this.noise(x * .21, z * .21) * .62 + this.noise(x * .52, z * .52 + 9) * .38; return 1 - (.12 + .34 * wood * smooth(.1, .8, side) * (c[1] > -3 ? 1 : .4)) * smooth(.40, .58, k); }
  // sun and sky that reach a car here: the same patches of shade that lie on the road
  light(s, d, o = []) { o[0] = o[1] = 1; if (this.night) return o; const r = this.map.road.at(s, 0, this.ql ||= {}); r.s = s; const v = this.shade(r, d, ZERO); o[0] = clamp((v - .56) / .28, .05, 1); o[1] = .72 + .28 * o[0]; return o; }
  paving(k) {
    const S = k.S('road'), rows = k.rows, strip = (a, b, [u0, u1], n = 1) => S.sweep(rows, r => { const q = []; for (let i = 0; i <= n; i++) { const d = at(a, b, i / n); q.push([d, 0, at(u0, u1, i / n), this.shade(r, d)]); } return q; });
    strip(-HALF, -HALF + .6, ART.yellow); strip(-HALF + .6, -.3, [L0 + W0, L1 - W0], 3); strip(-.3, .3, ART.double); strip(.3, HALF - .6, [L0 + W0, L1 - W0], 3); strip(HALF - .6, HALF, ART.yellow);
  }
  edges(k) {
    const C = k.S('conc'), Q = k.S('solid'), rows = k.rows, post = this.S.post;
    for (const right of [false, true]) {
      const sg = right ? 1 : -1, tidy = p => right ? p : p.reverse(), kind = rows.map(r => this.line(r, right)), K = new Map(rows.map((r, i) => [r, kind[i]])), run = (S, on, sec, len, cap) => { const a = this.reachOn(rows, kind.map(q => on(q) ? 1 : 0), 1); S.sweep(rows, r => a.has(r) ? tidy(sec(r)) : null, len, cap); };
      // kerb and channel
      run(C, q => q < 3, r => { const v = this.shade(r, sg * HALF); return [[sg * (HALF - .01), -.01, 0, .62 * v], [sg * HALF, .11, .03, .95 * v], [sg * (HALF + .16), .12, .07, 1.02 * v], [sg * (HALF + .17), .01, .1, .6 * v], [sg * (HALF + .46), .02, .2, .72 * v]]; }, 3);
      // a wall holds the foot of the slope
      run(C, q => q === 2, r => { const h = Math.max(.7, this.map.column(r.s, 0, right)[1]), v = this.shade(r, sg * 5), t = [.93 * v, .92 * v, .86 * v]; return [[sg * (FOOT + .04), -.1, 0, .55 * v], [sg * (FOOT + .07), .28, .08, .82 * v], [sg * (FOOT + .10 + h * .05), h * .8, h / 5, t], [sg * (FOOT + .12 + h * .06), h - .16, (h - .16) / 5, t], [sg * (FOOT + .06 + h * .06), h - .15, h / 5, 1.02 * v], [sg * (FOOT + .06 + h * .06), h + .04, h / 5 + .05, 1.06 * v], [sg * (FOOT + .46 + h * .06), h + .06, h / 5 + .14, 1.08 * v]]; }, 5);
      run(C, q => q === 3, r => [[sg * HALF, 0, 0, .6], [sg * (HALF + .04), .12, .04, .85], [sg * (HALF + .10), .95, .3, 1], [sg * (HALF + .36), .95, .36, 1.05], [sg * (HALF + .38), -.6, .8, .86], [sg * (HALF - .9), -1.2, 1.2, .5], [0, -1.25, 2.2, .42]], 4, right ? [0, 5] : [-5, 0]);
      run(Q, q => q === 1, r => RAIL.map(([o, h], j) => [sg * (HALF + .62 - o), h, 0, GALV.map(v => v * RS[j])]));
      rows.forEach((r, i) => { if (i === rows.length - 1 || K.get(r) !== 1 || r.i & 1) return; const d = sg * (HALF + .71); Q.stamp(post, r.x + r.nx * d, r.y + r.b * d - .3, r.z + r.nz * d, Math.atan2(-r.tx, -r.tz)); });
    }
  }
  ground(k) {
    this.carpet(k, k.half.map(r => { const left = this.side(r, false, -FOOT), right = this.side(r, true, FOOT), a = left[left.length - 1], b = right[0]; for (const [p, q, d, wall] of [[a, left[left.length - 2], -FOOT, left.wall], [b, right[1], FOOT, right.wall]]) { if (r.br) { p[1] = Math.min(p[1], -2.4); q[1] = mix(p[1], q[1], .4); } else if (!wall) p[1] = r.b * d - .03; } a[4] = r.br ? 1 : 0; return [[...left, ...right]]; }));
  }
  busy() { return false; }
  lamps(k) {
    const Q = k.S('solid'), night = this.night, P = night && k.S('pool'), Lt = night && k.S('lit'), o = {};
    for (const l of this.L) { if (l.s < k.s0 || l.s >= k.s1) continue; const d = l.right ? 5.05 : -5.05; this.at(k, l.s, d, o); const y = o.y - Math.abs(o.b * d) - .1; Q.stamp(this.S.low, o.x, y, o.z, o.yaw + (l.right ? Math.PI : 0)); k.keep.push([o.x, o.z, .8]); if (!night) continue; const h = this.at(k, l.s, l.d); k.glow.push([h.x, y + 7.6, h.z]); Lt.stamp(this.S.beam, h.x, y + 7.66, h.z, o.yaw, .5, .03, .18, [2.2, 1.9, 1.4]); this.pool(k, P, l.s, l.d, [-HALF, HALF], 27, 17); }
    if (night) for (const r of k.rows) { if (r === k.rows[k.rows.length - 1]) continue; const eye = (d, y, c) => k.studs.push([r.x + r.nx * d, r.y + r.b * d + y, r.z + r.nz * d, c]); if (r.i % 5 === 2) eye(0, .03, '#ffffff'); if (r.i % 6 === 0) { if (this.line(r, false) === 1) eye(-HALF - .54, .64, '#ff3a2a'); if (this.line(r, true) === 1) eye(HALF + .54, .64, '#ffa42e'); } }
  }
  // the run goes from one painted line to another; beyond them the road is closed with water-filled barriers
  extras(k) {
    if (!this.timed) return; const R = this.map.road, Q = k.S('solid'), o = {}, here = s => s >= k.s0 && s < k.s1;
    for (const s of [this.timed.start, this.timed.finish]) if (here(s)) for (let j = 0; j < 12; j++) for (let i = 0; i < 2; i++) { const w = 2 * (HALF - .32) / 12, d0 = -(HALF - .32) + j * w, s0 = s + i * .6, P = (a, b) => { this.at(k, a, b, o); return [o.x, o.y + .022, o.z]; }; Q.quad(P(s0, d0), P(s0, d0 + w), P(s0 + .6, d0 + w), P(s0 + .6, d0), i + j & 1 ? [.05, .05, .055] : [.92, .92, .89]); }
    for (const [s, f] of [[this.ends[0] - 2.9, 1], [this.ends[1] + 2.9, -1]]) if (here(clamp(s, .1, R.length - .1))) for (let j = 0; j < 6; j++) { const d = -HALF + .1 + (j + .5) * 1.3; this.at(k, s, d, o); Q.stamp(BLOCK, o.x, o.y, o.z, o.yaw, 1, 1, 1, j & 1 ? [.93, .93, .90] : [.80, .09, .06], true); this.at(k, s, d - .65, o); if (j && f) Q.stamp(LAMP, o.x, o.y + 1.02, o.z, o.yaw); }
  }
  // scrub along the verge and on top of the slope walls
  plant(k, plant) { const m = this.map, r = k.r; for (let s = k.s0; s < k.s1; s += 1.6) for (const right of [false, true]) { if (r() < .22) continue; const q = this.lines[right ? 1 : 0][Math.min(m.road.n - 1, Math.round(s / m.road.ds))]; if (q === 3) continue; const kind = m.kind(s, (right ? 1 : -1) * (HALF + 3)); if (kind === LAND.town && r() < .7) continue; const d = (right ? 1 : -1) * (HALF + (q === 2 ? 1.5 + r() * 1.6 : 1.5 + r() * 2)); plant(s, d, (this.boards?.hides(s, d) ? .5 : .7) + r() * (this.boards?.hides(s, d) ? .3 : 1.3), 3, 1.9); } }
  lampAt(s, o = {}) { let b = this.L[0], m = 1e9; for (const l of this.L) { const d = l.s - s; if (Math.abs(d) < Math.abs(m)) { m = d; b = l; } } this.map.road.at(b.s, b.d, o); o.y += 7.6; o.ds = m; o.tube = false; return o; }
}
