// What a driver needs to know about the two real roads: lanes, edges, limits, names, where to join and where it ends.
// Plain numbers, no DOM and no three.js, so the tests can take the car out on them.
import { LW } from './maps.js';

const CAR = .88, LANES = Array.from({ length: 9 }, (_, n) => Array.from({ length: n }, (_, j) => -(n - j - .5) * LW));   // centres, left to right
// where to join Route 9, metres along it. The first is the flattest straight for a timed run
export const JOIN = { tolo: 53500, shatin: 57125, tunnel: 61500, tsuenwan: 1150, shamtseng: 4800, tuenmun: 16850, yuenlong: 23225, santin: 28275, fanling: 35525 };

export function motorway(map, from = 'tolo') {
  const R = map.road, s0 = JOIN[from] ?? JOIN.tolo, fit = (lanes, wide) => s => Math.min(lanes(s), Math.max(1, Math.floor((wide(s) + .55) / LW))), n = fit(map.lanesAt, map.e), m = fit(map.oppAt, map.oe), L = R.length, exits = map.exits;   // a lane counts once there is room for it
  // waiting on the hard shoulder where there is one, otherwise in the left lane
  const wait = map.sh(s0) > 2.4 ? -(map.e(s0) + 1.36) : LANES[n(s0)][0];
  return {
    road: R, map, spawn: { s: s0, d: wait }, lanesAt: s => LANES[n(s)], rough: 1.1, joint: s => map.bridge(s) ? 36 : 0, limAt: map.limAt, nameAt: map.nameAt,
    // how far the middle of the car can go to the left and to the right
    edges(s, o = []) { const g = map.gap(s); o[0] = -(map.e(s) + map.sh(s)) + CAR; o[1] = (map.tunnel(s) ? .9 : map.bridge(s) ? .4 : Math.min(.55, g / 2 - .3)) - CAR; return o; },
    // a slip road leaves here and there is nothing to run into
    open: (s, right) => !right && !!map.gapL[Math.floor(R.wrap(s) / R.ds) % R.n],
    // the next way out: [distance, number, 中文, English, other route]
    next(s) { let b = null, near = 1e9; for (const e of exits) { const x = ((e[0] - s) % L + L) % L; if (x < near) { near = x; b = e; } } return [near, b[1], b[2], b[3], b[4]]; },
    traffic: true, count: (s, own) => own ? n(s) : m(s), gapAt: map.gap,
    // the other carriageway may lie higher or lower than ours
    rise: (s, d, b) => d > map.gap(s) * .5 ? map.lift(s) - b * map.gap(s) : 0,
  };
}

// Route Twisk is closed to other traffic for the run: from the line at one end to the line at the other
export function hill(map) {
  const R = map.road, L = R.length, P = map.places, by = z => P.find(p => p[1] === z), marks = ['川龍', '荃錦坳'].map(by).sort((a, b) => a[0] - b[0]);
  return {
    road: R, map, lim: [-3.2, 3.2], lane: -1.83, spawn: { s: 34, d: -1.83 }, rough: 1.7, joint: s => map.bridge(s) ? 24 : 0, limAt: () => 50, nameAt: map.nameAt, ends: [8, L - 10], line: { start: 60, finish: L - 90, marks: marks.map(p => [p[0], p[1]]) },
    next(s) { const p = P.find(p => p[0] > s + 5); return p ? [p[0] - s, '', p[1], p[2], ''] : null; },
  };
}
