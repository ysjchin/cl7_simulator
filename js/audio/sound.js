// Feeds the synthesiser from the running car. Audio only starts after a tap, as phones require.
import { EngineSynth } from './synth.js';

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
    if (!this.node) { this.ev.length = 0; return; } const S = c.s.sound, r2 = v => Math.round(v * 1000) / 1000, sl = Math.max(c.slip[0], c.slip[1], c.slip[2], c.slip[3]), fast = Math.hypot(c.u, c.v) > 2.5 || c.spinning;
    if (this.bar > .25 && c.ctl.throttle < .15 && this.thr > .35 && S.turbo) this.ev.push('bov'); this.bar = c.bar; this.thr = c.ctl.throttle;
    const inside = where === 'cabin' || where === 'dash' ? 1 : where === 'hood' ? .22 : 0, front = where === 'hood' ? .85 : where === 'orbit' ? .5 + .5 * Math.cos(ang) : 0;
    this.send({ rpm: Math.round(c.rpm), load: r2(c.load), thr: r2(c.ctl.throttle), vtec: r2(c.vtec), on: c.on ? 1 : 0, cut: c.cut ? 1 : 0, crank: c.crank > 0 ? 1 : 0, v: r2(c.u), gear: c.gear, boost: r2(c.bar), squeal: fast ? r2(Math.min(1, Math.max(0, (sl - .82) / .9))) : 0, scrape: r2(scrape), cabin: inside, front: r2(front), vol: r2(vol * this.vol), intake: S.intake, exhaust: S.exhaust, rasp: S.rasp, depth: S.depth, whine: S.whine, turbo: S.turbo, strip: S.cabin, lope: c.s.engine.lope, horn: horn ? 1 : 0 });
  }
}
