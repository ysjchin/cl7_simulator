// The instructor in the passenger seat: watches clutch, revs and jolts, and says one thing at a time.
import { RPM, G, clamp } from '../sim/spec.js';
import { num } from '../ui/dom.js';

export const DRILLS = [
  { id: 'bite', name: '搵咬合點', how: '平路入一波，唔使俾油。慢慢放極子，放到轉數微微跌、車頭升少少，停喺嗰度兩秒。' },
  { id: 'flat', name: '平路起步', how: '揸住 1,300–1,600 轉，放到咬合點停一停，架車郁咗先繼續放。' },
  { id: 'hill', name: '斜路起步', how: '揀 10% 或者 18% 斜路。拉住手掣，加到 2,300 轉左右，放到車頭升起先放手掣。' },
  { id: 'match', name: '補油落波', how: '六十公里左右，四波踩極子，補油到綠色三角位，入三波，放極子。' },
  { id: 'vtec', name: '拉到 VTEC', how: '二波踩盡油過 6,000 轉，聽到把聲變，斷油之前轉三波。' },
];
export class Coach {
  constructor(s, done = {}, onDone = () => {}) { this.s = s; this.done = done; this.pass = onDone; this.msg = null; this.L = null; this.J = null; this.stall = null; this.ax = 0; this.biteT = 0; this.was = 0; this.roll = 0; this.last = '–'; this.vt = false; this.trace = []; this.tt = 0; }
  say(cls, title, text, hold = 3) { this.msg = { cls, title, text, until: this.s.t + hold }; }
  tickOff(id) { if (this.done[id]) return; this.done[id] = 1; this.pass(id); }
  event(e) {
    if (e.type === 'stall') { this.stall = e; if (this.L) this.last = '死火'; this.L = null; }
    if (e.type === 'grind') this.say('bad', '打牙！', { clutch: '極子要踩到底先轉到波。', moving: '停定晒先入得後波。', speed: '呢個速度入呢個波，引擎會爆錶。' }[e.why] || '', 2.4);
    if (e.type === 'noclutch') this.say('warn', '著唔到車', '入咗波就要踩盡極子先著到車，或者推返去空波。', 2.8);
    if (e.type === 'deny') this.say('warn', '入唔到波', e.why === 'speed' ? '車速太高，落呢個波會超轉。' : '停定晒先入得後波。', 2);
    if (e.type === 'overrev') this.say('bad', `超轉 ${num(e.rpm)}`, '波太低。揀高一個波，或者慢啲放極子。', 3);
    if (e.type === 'gear' && e.g !== 0) { const c = this.s.car; this.down = e.g > 0 && e.g < this.was; if (Math.abs(c.u) > 2) this.J = { arm: true }; if (e.g === 3 && this.vt) this.tickOff('vtec'); this.vt = false; this.was = e.g; }
    if (e.type === 'crash') this.say('bad', '撞車', e.side ? '打橫擦到隔籬架車。轉線前望清楚。' : e.ahead ? '撞到前面架車，留多啲車距。' : '俾後面架車撞到。', 2.6);
    if (e.type === 'nosignal' && this.s.t > (this.nosig || 0)) { this.nosig = this.s.t + 45; this.say('warn', '未打燈', '轉線之前先打指揮燈，望鏡，再過。', 2.8); }
    if (e.type === 'hit') { if (e.end) this.say('bad', '前面封路', '呢條路行到呢度為止。想行返轉頭，撳暫停再揀「掉頭」。', 4); else this.say('bad', '撞欄', '入彎前收慢啲，望實彎位出口。', 2.4); }
    if (e.type === 'merge') this.say('', '左線就完', '打右燈，見有位就過隔籬線。', 3);
    if (e.type === 'exit') this.say('warn', '支路未開放', '跟返主線行，前面仲有路。', 2.6);
    if (e.type === 'line') this.say('good', '開始計時', '行到終點先停錶。', 2.4);
  }
  update(dt) {
    const s = this.s, c = s.car, rpm = c.rpm, e = c.engaged, one = c.gear === 1 || c.gear === -1, slope = s.world.road.slope || 0; this.ax += (c.ax - this.ax) * Math.min(1, dt / .035);
    if (c.on) this.stall = null; else if (!this.stall) this.L = null;
    // main beam with somebody in front
    if (s.el.high && s.others && s.t > (this.dim || 0) && s.others.some(o => { const g = s.traffic.gap(s.at.s, o.s); return g > 4 && g < 150; })) { this.dim = s.t + 40; this.say('warn', '收高燈', '前面有車，高燈會照盲人哋。', 2.8); }
    // the wrong way down a road that only goes one way
    this.wrong = s.world.lanesAt && s.dir < 0 && c.u > 3 ? (this.wrong || 0) + dt : 0; if (this.wrong > 1.5) { this.wrong = -9; this.say('bad', '行緊逆線', '睇住對面車，慢慢掉返轉頭。', 4); }
    // launches
    if (c.on && one && Math.abs(c.u) < .15 && !this.L) { this.L = { t: 0, E: 0, min: 1e4, go: false, s0: s.at.s, back: 0 }; }
    if (this.L) { const L = this.L; if (!one || !c.on) this.L = null; else { L.back = Math.min(L.back, (s.at.s - L.s0) * s.dir * Math.sign(c.gear)); if (c.locked && L.go && Math.abs(c.u) > .8) { const kJ = L.E / 1000; if (L.min < 700) { this.say('warn', '差啲死火', `轉數跌到 ${num(Math.round(L.min / 10) * 10)}。喺咬合點停耐少少，或者加少少油。`, 3.6); this.last = '拖轉'; } else if (kJ > 22 + slope * 160) { this.say('warn', '磨得太耐', `極子食咗 ${kJ.toFixed(0)} kJ，用咗 ${L.t.toFixed(1)} 秒。少啲油，放快少少。`, 3.6); this.last = '磨多咗'; } else { this.say('good', slope > .07 ? '斜路起步，靚！' : '起步乾淨', `${L.t.toFixed(1)} 秒，${kJ.toFixed(1)} kJ，最低 ${num(Math.round(L.min / 10) * 10)} 轉${L.back < -.25 ? `，溜後咗 ${(-L.back).toFixed(1)} 米` : ''}。`, 3.6); this.last = '乾淨'; if (s.mode === 'manual' && c.gear === 1) this.tickOff(slope > .07 && L.back > -.35 ? 'hill' : 'flat'); } this.L = null; } else if (c.tcap > 5 && !c.locked) { L.go = true; L.t += dt; L.E += Math.abs(c.tc * c.slipC) * dt; L.min = Math.min(L.min, rpm); } } }
    // holding the bite, no gas
    if (c.on && one && e > .1 && e < .62 && rpm < c.s.engine.idle * 1.1 && c.ctl.throttle < .05 && Math.abs(c.u) < 1.4) { this.biteT += dt; if (this.biteT > 1.8 && !this.done.bite) { this.say('good', '就係呢度', '呢個就係咬合點，記住隻腳嘅位置。', 3); this.tickOff('bite'); } } else this.biteT = Math.max(0, this.biteT - dt * 2);
    // how hard the clutch jerks the car after a shift on the move
    if (this.J?.arm && c.tcap > 15 && c.on && c.gear) this.J = { d: Math.round(Math.abs(c.slipC) * RPM), low: c.slipC < 0, t: 0, pk: 0, a0: this.ax, down: this.down };
    if (this.J && !this.J.arm) { const J = this.J; J.t += dt; J.pk = Math.max(J.pk, Math.abs(this.ax - J.a0) / G); if (J.t > .9) { if (J.d < 380 && J.pk < .32) { this.say('good', '對正轉數', `同波箱差 ${num(J.d)} 轉，只係頓咗 ${J.pk.toFixed(2)} g。`, 2.6); if (J.down && s.mode === 'manual') this.tickOff('match'); } else if (s.mode === 'manual') this.say('warn', `頓一頓 ${J.pk.toFixed(2)} g`, J.low ? `引擎慢過波箱 ${num(J.d)} 轉。放極子之前，補油到綠色三角位。` : `引擎快過波箱 ${num(J.d)} 轉。等轉數跌到綠色三角位先放。`, 3.2); this.J = null; } }
    if (c.vtecOn && c.gear === 2 && c.ctl.throttle > .8) this.vt = true; if (c.cut) this.vt = false;
    this.tt += dt; if (this.tt > 1 / 30) { this.tt = 0; this.trace.push([rpm, c.gear ? c.gearRpm : null, c.gear ? e : null, c.ctl.throttle]); if (this.trace.length > 300) this.trace.shift(); }
  }
  // the one line to show now
  line() {
    const s = this.s, c = s.car, rpm = c.rpm, e = c.engaged, m = s.mode === 'manual', kmh = Math.round(Math.abs(c.kmh)), lim = num(c.s.engine.limiter); if (this.msg && s.t < this.msg.until) return this.msg;
    if (c.crank > 0) return { title: '打緊著', text: '啱啱著車轉數會高少少，好快跌返落嚟。' };
    if (!c.on) { const q = this.stall; return q ? { cls: 'bad', title: '死火', text: (q.hand ? '手掣未放就鬆極子。' : q.braking ? '剎停之前要踩極子。' : q.moving ? '轉數跌得太低，早啲踩極子或者落波。' : '極子放得太快。揸住 1,500 轉左右，咬合點停一停先再放。') + (m ? '踩低極子，撳「著車」再嚟。' : '撳「著車」再嚟。') } : { title: '未著車', text: m ? '踩低極子（向下拖），撳「著車」。' : '撳「著車」就行得。' }; }
    if (c.cut) return { cls: 'warn', title: '斷油', text: `到咗 ${lim} 轉，轉高一個波。` }; if (c.spinning) return { cls: 'warn', title: '前轆空轉', text: '車呔食唔住。收少少油，或者放慢啲極子。' };
    if (s.world.map?.tunnel?.(s.at.s) && !s.el.out.low && kmh > 15) return { cls: 'warn', title: '入隧道', text: '隧道入面要開大燈。' };
    if (s.world.sky?.p.lights && !s.el.out.low && kmh > 15) return { cls: 'warn', title: '未開大燈', text: '天黑，開返大燈先睇到路，人哋先見到你。' };
    if (c.gear > 0 && c.u < -.3) return { cls: 'bad', title: '溜後', text: '搵到咬合點頂住架車，先好放掣。' }; if (s.input.hand && c.gear && (e > .25 || !m)) return { cls: 'warn', title: '手掣未放', text: Math.abs(c.u) < .3 && m ? '到咗咬合點、有油？放手掣，繼續慢慢放極子。' : '你拉住手掣行緊。' };
    if (c.heat > 220) return { cls: 'bad', title: '極子過熱', text: '半極子太耐。少啲油，快啲放晒佢。' }; if (!m) return { title: c.gear === 0 ? '空波' : c.gear < 0 ? '後波' : `${c.gear} 波`, text: c.gear === 0 ? '入波先行得。' : c.vtecOn ? 'VTEC 開咗，高角度凸輪接手。' : `${kmh} km/h` };
    if (c.gear === 0) return { title: '空波', text: '踩盡極子，入一波。' }; if (e === 0) return { title: '極子踩低咗', text: '俾少少油，慢慢放到咬合點。' };
    if (!c.locked) { if (rpm < 1000) return { cls: 'warn', title: '轉數跌緊', text: '加少少油，或者停一停唔好再放。' }; const d = num(Math.round(Math.abs(c.slipC) * RPM / 10) * 10); return { title: '半極子', text: `引擎${c.slipC >= 0 ? '快' : '慢'}過波箱 ${d} 轉。${Math.abs(c.u) > .8 ? '指針對正綠色三角先放晒。' : '慢慢放到兩條線疊埋。'}` }; }
    if (rpm < 1300 && c.ctl.throttle > .4) return { cls: 'warn', title: '拖波', text: '轉數太低又大油，落一個波。' }; if (s.input.clutch > .05) return { cls: 'warn', title: '隻腳仲擱喺極子', text: '已經咬實，鬆晒隻腳，慳返塊極子。' }; if (c.vtecOn) return { cls: 'good', title: 'VTEC', text: `高角度凸輪接手，${lim} 轉之前轉波。` };
    return { cls: 'good', title: '咬實咗', text: `${c.gear < 0 ? '後' : c.gear} 波，${kmh} km/h。` };
  }
}
void clamp;
