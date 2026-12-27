// Feeds the synthesiser from the running car. Audio only starts after a tap, as phones require.
import { EngineSynth } from './synth.js';

// What the tyres are doing, for the synthesiser. A tyre scrubs as soon as it works, starts to sing at about four fifths of its
// grip and is loudest once it slides; the loaded one drowns the other. With the ABS working it chirps instead.
const unit = v => Math.min(1, Math.max(0, v));
export function tyreNoise(c) {
  const o = { sqL: 0, sqR: 0, lock: 0, bear: 1, scrub: 0, abs: c.absOn ? 1 : 0 }, kp = c.s.tyre.kappaP; if (Math.hypot(c.u, c.v) < 2.5 && !c.spinning) return o; let W = 0, lock = 0, bear = 0;
  for (let i = 0; i < 4; i++) { const sl = c.slip[i], w = Math.min(2, c.fz[i] / 3600); if (w < .07) continue; const q = unit((sl - (c.absOn && i < 2 ? .62 : .80)) / .75) * Math.min(1, Math.sqrt(w)), k = i & 1 ? 'sqR' : 'sqL'; o[k] = Math.max(o[k], q); o.scrub = Math.max(o.scrub, unit((sl - .32) / .6) * Math.min(1, w) * Math.min(1, Math.abs(c.u) / 12)); W += q; lock += q * unit(Math.abs(c.kap[i]) / kp / Math.max(.2, sl)); bear += q * w; }
  if (W > 0) { o.lock = lock / W; o.bear = bear / W; } return o;
}

export class Sound {
  constructor() { this.ctx = null; this.node = null; this.on = true; this.vol = .8; this.last = {}; this.ev = []; this.live = false; }
  // call from any tap or key; safe to call again and again
  unlock() {
    if (!this.on) return; if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iOS */ }
    const ctx = this.ctx = new C({ latencyHint: 'interactive' }); ctx.resume?.().catch(() => {}); this.load(ctx);
  }
  async load(ctx) {
    try { await ctx.audioWorklet.addModule(new URL('./synth.js', import.meta.url).href); const n = new AudioWorkletNode(ctx, 'cl7', { numberOfInputs: 0, outputChannelCount: [2] }); n.connect(ctx.destination); this.node = o => n.port.postMessage(o); }
    catch { const s = new EngineSynth(ctx.sampleRate), n = ctx.createScriptProcessor(1024, 0, 2); n.onaudioprocess = e => s.render(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1), 1024); n.connect(ctx.destination); this.keep = n; this.node = o => s.set(o); }
    this.last = {};
  }
  event(e) { this.ev.push(e); }
  setOn(v) { this.on = v; if (v) this.unlock(); else this.ctx?.suspend().catch(() => {}); }
  hush() { this.send({ vol: 0 }); }
  send(o) { if (!this.node) return; const d = {}; let n = 0; for (const k in o) if (o[k] !== this.last[k]) { d[k] = this.last[k] = o[k]; n++; } if (this.ev.length) { d.ev = this.ev.splice(0); n++; } if (n) this.node(d); }
  // c: Vehicle; where: cabin | hood | chase | orbit; ang: camera angle from the nose, radians
  frame(c, where, { scrape = 0, ang = Math.PI, vol = 1, horn = false } = {}) {
    if (!this.node) { this.ev.length = 0; return; } const S = c.s.sound, r2 = v => Math.round(v * 1000) / 1000, T = tyreNoise(c);
    if (this.bar > .25 && c.ctl.throttle < .15 && this.thr > .35 && S.turbo) this.ev.push('bov'); this.bar = c.bar; this.thr = c.ctl.throttle;
    const inside = where === 'cabin' || where === 'dash' ? 1 : where === 'hood' ? .22 : 0, front = where === 'hood' ? .85 : where === 'orbit' ? .5 + .5 * Math.cos(ang) : 0;
    this.send({ rpm: Math.round(c.rpm), load: r2(c.load), thr: r2(c.ctl.throttle), vtec: r2(c.vtec), on: c.on ? 1 : 0, cut: c.cut ? 1 : 0, crank: c.crank > 0 ? 1 : 0, v: r2(c.u), gear: c.gear, boost: r2(c.bar), sqL: r2(T.sqL), sqR: r2(T.sqR), lock: r2(T.lock), bear: r2(T.bear), scrub: r2(T.scrub), abs: T.abs, scrape: r2(scrape), cabin: inside, front: r2(front), vol: r2(vol * this.vol), intake: S.intake, exhaust: S.exhaust, rasp: S.rasp, depth: S.depth, whine: S.whine, turbo: S.turbo, strip: S.cabin, lope: c.s.engine.lope, horn: horn ? 1 : 0 });
  }
}
