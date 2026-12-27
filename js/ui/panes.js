// The slips that slide over the screen: where to drive, plate, dyno, settings, pause.
import { h, tap, num, time } from './dom.js';
import { SITES, loadMap } from '../world/sites.js';
import { LOOP, STARTS, HILL } from '../data/places.js';
import { SHEET, FROM } from '../data/car.js';
import { SHEETS, plateText } from '../save.js';
import { DRILLS } from '../drive/coach.js';
import { dynoReport } from './dyno.js';
import { tilt } from '../drive/controls.js';
import { lampsPane } from './lamps.js';

export function pane(title, body, { cls = '', close = true, onclose } = {}) {
  const d = h('dialog', { class: `pane ${cls}`, 'aria-label': title }), shut = () => { if (!d.isConnected) return; d.close?.(); d.remove(); onclose?.(); };
  d.append(h('header', {}, h('h2', {}, title), close ? tap(h('button', { class: 'ib', 'aria-label': '關閉' }, h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', html: '<path d="M6 6l12 12M18 6 6 18"/>' })), shut) : null), h('div', { class: 'body', tabindex: -1, autofocus: true }, body)); d.addEventListener('cancel', e => { e.preventDefault(); if (close) shut(); }); d.addEventListener('pointerdown', e => { if (e.target === d && close) shut(); });
  document.body.append(d); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); d.shut = shut; return d;
}
// one choice out of a few, side by side
export function pick(label, opts, val, on, help) {
  const id = `p${Math.random().toString(36).slice(2, 8)}`, tip = h('p', { class: 'help' }), g = h('div', { class: 'seg', role: 'radiogroup', 'aria-labelledby': id }), set = v => { for (const b of g.children) b.setAttribute('aria-checked', String(b.dataset.v === String(v))); const o = opts.find(o => String(o[0]) === String(v)); tip.textContent = o?.[2] || help || ''; tip.hidden = !tip.textContent; };
  for (const [v, t] of opts) g.append(tap(h('button', { role: 'radio', 'data-v': String(v), type: 'button' }, t), async () => { const r = await on(v); if (r !== false) set(v); })); set(val); const f = h('div', { class: 'field' }, h('span', { class: 'lab', id }, label), g, tip); f.set = set; return f;
}
export const flip = (label, val, on, help) => { const i = h('input', { type: 'checkbox', role: 'switch' }); i.checked = val; i.addEventListener('change', () => on(i.checked)); return h('label', { class: 'field flip' }, h('span', { class: 'lab' }, label, help ? h('small', {}, help) : null), i); };
export const HOW = {
  manual: ['手指撳住踏板向下拖係踩，放手會彈返。', '撳住極子唔放，隻手指向左右掃，就轉一個波；亦可以拖波棍。', '著車：踩低極子，撳「著車」。', '紅針係引擎轉數，綠色三角係波箱轉數；兩個疊埋先放晒極子，架車就唔會頓。'],
  easy: ['加減波撳「＋」同「−」，電腦幫你踩極子。', '迫力同油門：撳住向下拖。', '左邊左右滑係扭軚。'], auto: ['撳 D 就行，自動轉波。', '迫力同油門：撳住向下拖。', '左邊左右滑係扭軚。'],
};
export const howTo = mode => h('ul', { class: 'how' }, HOW[mode].map(t => h('li', {}, t)));

async function steerBy(st, v) { if (v !== 'tilt') { st.set.steerBy = v; return true; } if (!await tilt.ask()) { note('部機唔俾讀取陀螺儀。喺 iPhone 嘅 Safari 開，撳「允許」就得。'); return false; } st.set.steerBy = 'tilt'; return true; }
let nt = 0; export function note(t) { let e = document.querySelector('.note'); if (!e) { e = h('div', { class: 'note', role: 'status' }); } (document.querySelector('dialog[open]') || document.body).append(e); e.textContent = t; e.classList.add('on'); clearTimeout(nt); nt = setTimeout(() => e.classList.remove('on'), 3400); }

const shot = (id, night) => `assets/${id}${night ? '-night' : ''}.jpg`, WAY = [[false, '荃灣 → 石崗'], [true, '石崗 → 荃灣']];
// Route 9 from above: tap a dot to join there. The middle of the loop says what that stretch is like
function loop(S) {
  const say = h('div', { class: 'say' }), dots = STARTS.map(p => tap(h('button', { role: 'radio', type: 'button', 'data-side': p.side, style: { left: `${p.x / 3.2}%`, top: `${p.y / 2.24}%` } }, h('span', {}, p.name)), () => { S.from = p.id; draw(); }));
  const draw = () => { STARTS.forEach((p, i) => dots[i].setAttribute('aria-checked', String(p.id === S.from))); const p = STARTS.find(p => p.id === S.from) || STARTS[0]; say.replaceChildren(h('b', {}, p.road), h('i', { class: 'lim' }, String(p.lim)), h('span', {}, p.note)); };
  draw(); return h('div', { class: 'field' }, h('span', { class: 'lab', id: 'joinat' }, '由邊度上九號幹線', h('small', {}, '順時針行，成個圈 70.8 公里')), h('div', { class: 'loop', role: 'radiogroup', 'aria-labelledby': 'joinat' }, h('svg', { viewBox: '0 0 320 224', 'aria-hidden': 'true', html: `<path class="cas" d="${LOOP}"/><path class="way9" d="${LOOP}"/><path class="arr" d="M226.500 55l5.500 5 4.500-6M95.300 201.500l-1-7-6 3.500M37 118.500l2.500-6.500 5 5"/>` }), say, ...dots));
}
// Route Twisk from the side, and which way to drive it
function hill(S, best, on) {
  const svg = h('svg', { class: 'hillp', viewBox: '0 0 320 108', role: 'img', 'aria-label': '荃錦公路高低圖：荃灣 33 米，川龍 309 米，荃錦坳 478 米，石崗 55 米', html: `<path class="ground" d="${HILL.line}L309.500 90L10 90Z"/><path class="top" d="${HILL.line}"/>${HILL.at.map(([x, y, n, m], i) => { const foot = i === 0 || i === 3, end = i === 3 ? 'end' : i === 1 ? 'end' : i ? 'middle' : 'start', X = i === 3 ? 311 : i === 1 ? x + 4 : i ? x : 9; return `<circle cx="${x}" cy="${y}" r="3.500"/><text x="${X}" y="${foot ? 103 : y - 9}" text-anchor="${end}">${n}<tspan class="m" dx="3">${m} 米</tspan></text>`; }).join('')}` });
  const rec = v => [best.tw, best.twb][+v]; return h('div', { class: 'field' }, svg, pick('方向', WAY.map(([v, t]) => [v, t, rec(v) ? `最快 ${time(rec(v))}` : v ? '先長命斜上荃錦坳，再落荃灣。' : '由市區上到 478 米高嘅荃錦坳，再落石崗。']), S.back, v => { S.back = v; on?.(); }));
}
export function sitesPane(app) {
  const st = app.st, S = st.set, best = st.best[st.sheet] || {}, when = h('div'), extra = h('div'), how = h('div'), rec = { lane: () => `${DRILLS.filter(d => st.done[d.id]).length} / ${DRILLS.length} 個練習`, highway: () => best.t400 ? `0–400：${best.t400.toFixed(2)} 秒` : '', touge: () => { const t = [best.tw, best.twb].filter(Boolean); return t.length ? `最快：${time(Math.min(...t))}` : ''; } };
  const cards = h('div', { class: 'sites', role: 'radiogroup', 'aria-label': '場地' }, SITES.map(s => tap(h('button', { role: 'radio', type: 'button', 'data-id': s.id }, h('img', { src: shot(s.id, S.night), alt: '', width: 480, height: 300 }), h('b', {}, s.name), h('span', {}, s.note), h('small', {}, rec[s.id]())), () => { S.site = s.id; draw(); })));
  // the map is on its way while the driver is still choosing
  const draw = () => { loadMap(S.site, S.back).catch(() => {}); for (const c of cards.children) { c.setAttribute('aria-checked', String(c.dataset.id === S.site)); const i = c.querySelector('img'), u = shot(c.dataset.id, S.night); if (i.getAttribute('src') !== u) i.src = u; } when.replaceChildren(pick('時間', [[false, '日頭'], [true, '夜晚']], S.night, v => { S.night = v; draw(); })); extra.replaceChildren(...(S.site === 'lane' ? [pick('斜度', [[0, '平路'], [.05, '5%'], [.1, '10%'], [.18, '18%']], S.slope, v => { S.slope = v; })] : S.site === 'highway' ? [loop(S), flip('其他車', S.traffic, v => { S.traffic = v; }, '收埋先計到乾淨嘅 0–400。')] : [hill(S, best)])); how.replaceChildren(h('details', { class: 'howto' }, h('summary', {}, '點揸'), howTo(S.mode))); };
  const body = [cards, extra, when, pick('波箱', [['manual', '極子＋H 波', '真係踩極子，會死火。'], ['easy', '加減波', '自己揀波，極子自動。'], ['auto', '自動波', '只需迫力同油門。']], S.mode, v => { S.mode = v; draw(); }),
    pick('扭軚', [['auto', '自動跟線', '專心練腳法同轉波。左右掃畫面可以轉線。'], ['tilt', '側手機', '部機當軚環，輕輕側就得。'], ['slide', '拇指滑', '極子模式喺迫力或油門上面左右滑；其他模式用左邊軚環。']], S.steerBy, v => steerBy(st, v)), pick('視角', [['cabin', '車廂'], ['dash', '錶板'], ['hood', '車頭'], ['chase', '車尾']], S.view, v => { S.view = v; }), how, tap(h('button', { class: 'go wide', type: 'button' }, '落場'), () => { app.save(); d.shut(); app.drive(); })];
  draw(); const d = pane('去邊度試車', body, { cls: 'tall', onclose: () => app.save() }); return d;
}
export function platePane(app) {
  const st = app.st, b = st.builds[st.sheet], S = app.stage, msg = h('p', { class: 'help' }, '跟香港自訂車牌格式：最多 8 個字，空位都計。I 同 O 會當 1 同 0，冇 Q。'), i = h('input', { class: 'plate', type: 'text', maxlength: 10, autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': '車牌', value: b.plate });
  i.addEventListener('input', () => { const v = plateText(i.value); if (/q/i.test(i.value)) note('香港車牌唔用 Q。'); if (v !== i.value) i.value = v; b.plate = v.trim() || 'CL 7'; app.change(b); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') d.shut(); });
  S.car.openTo = 0; S.car.xray(false); S.look('plate'); app.wake(); const d = pane('車牌', [i, msg, pick('款式', [['square', '兩行'], ['long', '一行']], b.plateStyle, v => { b.plateStyle = v; app.change(b); S.look('plate'); app.wake(); }), tap(h('button', { class: 'go wide', type: 'button' }, '用呢個車牌'), () => d.shut())], { cls: 'low', onclose: () => { b.plate = plateText(i.value).trim() || 'CL 7'; app.change(b); app.home(); } }); i.focus(); i.select(); return d;
}
export function dynoPane(app) {
  const f = app.fig, s = app.stockFig, rep = dynoReport(s, f), rows = [['0–100 km/h', 't100', 2, '秒'], ['0–400 米', 't400', 2, '秒'], ['400 米尾速', 'v400', 0, 'km/h'], ['100–0 煞停', 'stop', 1, '米'], ['側向抓地', 'g', 2, 'g'], ['極速', 'top', 0, 'km/h'], ['車重', 'kg', 0, 'kg']], cell = (o, k, d, u) => o[k] === undefined ? '計緊' : `${num(o[k], d)} ${u}`;
  return pane('馬力機報告', [rep, h('table', { class: 'spec' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, '你架車'), h('th', {}, '原廠'))), h('tbody', {}, rows.map(([l, k, d, u]) => h('tr', {}, h('th', { scope: 'row' }, l), h('td', {}, cell(f, k, d, u)), h('td', {}, cell(s, k, d, u)))))), h('p', { class: 'help' }, '數字由遊戲入面同一套物理跑出嚟：平路、一個人、滾咗 30 厘米先開始計時。改裝件嘅增益係一般數值，唔代表任何牌子。')], { cls: 'tall' });
}
export function specPane() { return pane('原廠資料', [h('table', { class: 'spec' }, h('tbody', {}, SHEET.map(([a, b, c]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b, FROM[c] ? h('small', {}, FROM[c]) : ''))))), h('h3', {}, '資料來源'), h('ul', { class: 'src' }, [['Honda 新聞稿，2002 年 10 月 10 日', 'https://global.honda/jp/news/2002/4021010-accord.html'], ['Honda Fact Book，Euro R 諸元', 'https://www.honda.co.jp/factbook/auto/ACCORD/200210/33.html'], ['Honda 歷代車款網站，Accord Euro R', 'https://www.honda.co.jp/auto-archive/accord/4door/euro-r2008/grade-data/'], ['名車文化研究所，Accord Euro R', 'https://meisha.co.jp/?p=22059'], ['車身色號：ANT', 'https://ant-llc.co.jp/car/color_code/honda/accord/'], ['自訂車牌格式：香港運輸署', 'https://www.td.gov.hk/en/public_services/vehicle_registration_mark/pvrm_application/index.html'], ['道路、建築物同地名：© OpenStreetMap 貢獻者（ODbL）', 'https://www.openstreetmap.org/copyright'], ['地形：香港特別行政區政府地政總署，5 米數碼地形模型', 'https://data.gov.hk/en-data/dataset/hk-landsd-openmap-5m-grid-dtm'], ['路牌同快速公路：香港運輸署', 'https://www.td.gov.hk/en/road_safety/road_users_code/index/chapter_8_the_language_of_the_road/direction_signs_/index.html'], ['車房道具：NVIDIA SimReady Assets', 'https://huggingface.co/datasets/nvidia/simready-assets'], ['道具授權條款：CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.zh-hant']].map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t)))), h('p', { class: 'help' }, '冇註明嘅數字全部係 Honda 自己公布。寫住「車史網站」「零件目錄」「北美 TSX」嘅，係喺 Honda 日本資料搵唔到，先用第二度嘅。'), h('p', { class: 'help' }, '九號幹線同荃錦公路嘅路線、高低、線數、限速、出口、隧道同建築物位置都係照公開地圖資料整。路燈、欄杆、樹、樓面樣式同荃錦公路嘅標線係估計，唔係逐樣度過。'), h('p', { class: 'help' }, '車房同街邊有十三件道具係 NVIDIA 嘅，已減面，貼圖轉做頂點顏色。3D 引擎係 three.js（MIT），字體係 Barlow Condensed（OFL）。非 Honda 官方作品。')], { cls: 'tall' }); }

// two taps, no system dialog; records are emptied in place because a drive in progress holds on to them
function wiper(app) {
  const b = h('button', { class: 'line wide', type: 'button' }, '清除紀錄'); let armed = null; const off = () => { clearTimeout(armed); armed = null; b.textContent = '清除紀錄'; };
  return tap(b, () => {
    if (!armed) { b.textContent = '再撳一次確定'; armed = setTimeout(off, 4000); note('計時、加速同練習紀錄都會清走，改裝會留低。'); return; }
    off(); for (const o of [...Object.values(app.st.best), app.st.done]) for (const k of Object.keys(o)) delete o[k]; app.save(); note('清除咗。');
  });
}
export function settingsPane(app) {
  const wipe = wiper(app), st = app.st, S = st.set, up = (k, f) => v => { S[k] = v; app.applySettings(); f?.(v); }, vol = h('input', { type: 'range', min: 0, max: 1, step: .05, value: S.vol, 'aria-label': '音量' }); vol.addEventListener('input', () => up('vol')(+vol.value));
  return pane('設定', [flip('聲音', S.sound, up('sound')), flip('提示音', S.chime, up('chime'), '指揮燈嘀嗒聲、安全帶同車門「叮叮」聲。'), h('label', { class: 'field flip' }, h('span', { class: 'lab' }, '音量'), vol), pick('入波', [['both', '兩樣都得'], ['swipe', '掃極子'], ['lever', '波棍']], S.shift, up('shift')), pick('掃邊面係加波', [['right', '向右'], ['left', '向左']], S.dir, up('dir')), pick('波棍位置', [['left', '左'], ['right', '右']], S.lever, up('lever')), pick('放手之後', [['spring', '踏板彈返'], ['sticky', '停喺原位']], S.pedals, up('pedals')), pick('扭軚靈敏度', [[.7, '慢'], [1, '中'], [1.4, '快']], S.sense, up('sense')), h('div', { class: 'field' }, tap(h('button', { class: 'line', type: 'button' }, '校正手機水平'), async () => { if (await tilt.ask()) { setTimeout(() => { tilt.zero = tilt.angle; note('校正咗，而家呢個角度係直行。'); }, 260); } else note('部機冇陀螺儀，或者未允許。'); })),
    pick('畫質', [['auto', '自動'], ['high', '高'], ['low', '慳電']], S.quality, up('quality')), flip('教練提示', S.coach, up('coach')), flip('轉數軌跡', S.trace, up('trace'), '白：引擎，綠：波箱，藍：極子，橙：油門。'), flip('入彎提示', S.line, up('line'), '山路顯示下一個彎嘅建議車速。'), h('div', { class: 'field two' }, tap(h('button', { class: 'line', type: 'button' }, '錶板燈號'), () => app.lamps()), tap(h('button', { class: 'line', type: 'button' }, '原廠資料'), () => specPane())), wipe, h('p', { class: 'help' }, '想全螢幕玩：Safari 撳「分享」，再揀「加入主畫面」。之後冇網絡都開到。')], { cls: 'tall', onclose: () => app.save() });
}
export function pausePane(app, D) {
  const st = app.st, S = st.set, b = st.best[st.sheet] || {}, m = S.mode === 'manual', go = f => () => { d.shut(true); f?.(); }, rec = [['荃灣上荃錦坳落石崗', b.tw && time(b.tw)], ['石崗上荃錦坳落荃灣', b.twb && time(b.twb)], ['0–100', b.t100 && `${b.t100.toFixed(2)} 秒`], ['0–400', b.t400 && `${b.t400.toFixed(2)} 秒`], ['100–0', b.b100 && `${b.b100.toFixed(1)} 米`]].filter(r => r[1]);
  const d = pane('暫停', [h('div', { class: 'field two' }, tap(h('button', { class: 'go', type: 'button' }, '繼續'), go()), tap(h('button', { class: 'line', type: 'button' }, '由頭嚟過'), go(() => D.restart()))), S.site === 'lane' ? pick('斜度', [[0, '平路'], [.05, '5%'], [.1, '10%'], [.18, '18%']], S.slope, v => { S.slope = v; D.slope(v); }) : S.site === 'highway' ? h('div', {}, loop(S), tap(h('button', { class: 'line wide', type: 'button' }, '去呢度再開始'), go(() => app.drive()))) : h('div', { class: 'field' }, tap(h('button', { class: 'line wide', type: 'button' }, S.back ? '掉頭：由荃灣上石崗' : '掉頭：由石崗返荃灣'), go(() => { S.back = !S.back; app.save(); app.drive(); }))), m ? h('section', {}, h('h3', {}, '練習'), h('ul', { class: 'drills' }, DRILLS.map(q => h('li', { 'data-ok': st.done[q.id] ? 1 : 0 }, h('i', { class: 'tick' }), h('b', {}, q.name), h('span', {}, q.how))))) : null, h('details', { class: 'howto' }, h('summary', {}, '點揸'), howTo(S.mode)),
    rec.length ? h('section', {}, h('h3', {}, `${SHEETS.find(s => s.id === st.sheet).name}最佳紀錄`), h('table', { class: 'spec' }, h('tbody', {}, rec.map(([a, v]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, v)))))) : null, h('div', { class: 'field three' }, tap(h('button', { class: 'line', type: 'button' }, '錶板燈號'), () => app.lamps()), tap(h('button', { class: 'line', type: 'button' }, '設定'), () => settingsPane(app)), tap(h('button', { class: 'line', type: 'button' }, '返車房'), go(() => app.toGarage())))], { cls: 'tall', onclose: () => { if (app.screen === 'drive') app.resume(); } }); return d;
}
export { lampsPane };
export function gotPane(app, build) { const d = pane('收到一套改裝', [h('p', {}, '放入邊張單？會蓋過嗰張單原有嘅改裝。'), h('div', { class: 'seg' }, SHEETS.map(s => tap(h('button', { type: 'button' }, s.name), () => { app.st.builds[s.id] = build; d.shut(); app.pick(s.id); })))], { cls: 'low' }); return d; }
