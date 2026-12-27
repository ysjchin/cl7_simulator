// The tyres have to sound like rubber, not like a whistle: checked against figures measured from recordings of real skids.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EngineSynth } from '../js/audio/synth.js';
import { tyreNoise } from '../js/audio/sound.js';
import { Vehicle } from '../js/sim/vehicle.js';
import { buildSpec } from '../js/sim/spec.js';
import { stockBuild } from '../js/data/parts.js';

const SR = 48000, spec = buildSpec(stockBuild());
function render(set, sec = 1.4) { const s = new EngineSynth(SR), n = Math.round(sec * SR), l = new Float32Array(n), r = new Float32Array(n); s.set({ vol: .8, cabin: 0, v: 0, ...set }); s.render(l, r, n); return { l: l.subarray(9600), r: r.subarray(9600) }; }
// power at each frequency, 25 Hz apart, by Goertzel over 40 ms windows
function bands(x) { const N = 1920, P = new Float64Array(240); for (let o = 0; o + N <= x.length; o += N) for (let k = 1; k < 240; k++) { const c = 2 * Math.cos(2 * Math.PI * k * 25 / SR); let a = 0, b = 0; for (let i = 0; i < N; i += 1) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / N), q = x[o + i] * w + c * a - b; b = a; a = q; } P[k] += a * a + b * b - c * a * b; } return P; }
const sum = (P, lo, hi) => { let s = 0; for (let k = 1; k < P.length; k++) if (k * 25 >= lo && k * 25 < hi) s += P[k]; return s; };
const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

test('a squeal sits where recorded skids do, spread over many notes', () => {
  const P = bands(render({ sqL: 1, sqR: .8, bear: 1.4 }).l), all = sum(P, 100, 6000), low = sum(P, 600, 1200) / all, high = sum(P, 1200, 2500) / all, top = Math.max(...P) / all;
  assert.ok(low > .35 && low < .82, `600–1200 Hz ${low.toFixed(2)}`); assert.ok(high > .18 && high < .62, `1200–2500 Hz ${high.toFixed(2)}`); assert.ok(sum(P, 2600, 6000) / all < .03, 'next to nothing above'); assert.ok(sum(P, 100, 550) / all < .04, 'or below'); assert.ok(top < .2, `no single note takes over: ${top.toFixed(2)}`);
});
test('the squeal keeps moving and stays in range', () => {
  const { l, r } = render({ sqL: 1, sqR: 1 }, 2), e = []; for (let o = 0; o + 480 <= l.length; o += 480) e.push(rms(l.subarray(o, o + 480))); const m = e.reduce((a, b) => a + b) / e.length, sd = Math.sqrt(e.reduce((s, v) => s + (v - m) ** 2, 0) / e.length) / m;
  assert.ok(sd > .15 && sd < .5, `level wobble ${sd.toFixed(2)}`); for (const x of [l, r]) assert.ok(x.every(v => Number.isFinite(v) && Math.abs(v) < .9));
});
test('ABS chops it into chirps, and one side at a time stays on its side', () => {
  const g = render({ sqL: .5, sqR: .5, lock: 1, abs: 1 }, 2).l, e = []; for (let o = 0; o + 480 <= g.length; o += 480) e.push(rms(g.subarray(o, o + 480))); const s = [...e].sort((a, b) => a - b); assert.ok(s[Math.floor(s.length * .9)] > 2.4 * s[Math.floor(s.length * .1)]);
  const one = render({ sqL: 1 }); assert.ok(rms(one.l) > 1.5 * rms(one.r));
});
test('tyres are quiet when cruising, sing in a hard bend and under wheelspin', () => {
  const v = new Vehicle(spec); v.reset({ speed: 25, gear: 5, running: true }); v.ctl.throttle = .2; for (let i = 0; i < 1500; i++) v.step(.001); let o = tyreNoise(v); assert.equal(o.sqL + o.sqR, 0); assert.ok(o.scrub < .05);
  v.reset({ speed: 20, gear: 3, running: true }); v.ctl.throttle = .3; for (let i = 0; i < 1600; i++) { v.ctl.steer = Math.min(.5, i / 900); v.step(.001); } o = tyreNoise(v); assert.ok(o.sqL > .7, `right-hand bend: the left tyres carry the car (${o.sqL.toFixed(2)})`); assert.ok(o.sqL > o.sqR); assert.ok(o.lock < .4);
  v.reset({ speed: 0, gear: 1, running: true }); v.ctl.steer = 0; v.ctl.throttle = 1; v.we = 600; for (let i = 0; i < 400; i++) { v.ctl.clutch = Math.max(0, 1 - i / 60); v.step(.001); } o = tyreNoise(v); assert.ok(o.sqL > .5 && o.lock > .9, 'wheelspin');
  v.reset({ speed: 28, gear: 4, running: true }); v.ctl.throttle = 0; v.ctl.clutch = 1; v.ctl.brake = 1; for (let i = 0; i < 1500; i++) v.step(.001); o = tyreNoise(v); assert.equal(o.abs, 1); assert.ok(o.sqL > .15 && o.lock > .9, 'chirping under ABS');
});
