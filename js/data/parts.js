// Tuning catalogue. Every option edits the plain numbers in `spec`
// (see js/sim/spec.js); nothing here is a hidden bonus, the car gets quicker or
// slower only because the physics runs with different numbers.
//
// Gains are typical figures for bolt-on K20A parts, not claims about any brand.

// multiply both cam curves: points are [rpm, % on low cam, % on high cam]
const gain = pts => s => {
  const E = s.engine, n = E.low.length;
  for (let i = 0; i < n; i++) {
    const r = i * E.dr;
    E.low[i] *= 1 + lerpPts(pts, r, 1) / 100;
    E.high[i] *= 1 + lerpPts(pts, r, 2) / 100;
  }
};
function lerpPts(p, x, k) {
  if (x <= p[0][0]) return p[0][k];
  for (let i = 1; i < p.length; i++) if (x <= p[i][0]) {
    const t = (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
    return p[i - 1][k] + t * (p[i][k] - p[i - 1][k]);
  }
  return p[p.length - 1][k];
}
const all = (...f) => s => f.forEach(g => g(s));
const kg = (dm, front = 0.6) => s => {           // add mass at a front share, keeps the balance honest
  const f = s.mass * s.frontShare + dm * front;
  s.mass += dm; s.frontShare = f / s.mass;
};

export const GROUPS = [
  { id: 'engine', name: '引擎' },
  { id: 'drive', name: '傳動' },
  { id: 'chassis', name: '底盤' },
  { id: 'wheels', name: '車轆' },
  { id: 'body', name: '外觀' },
  { id: 'cabin', name: '車廂' },
];

export const PARTS = [
  // ───────── engine
  { id: 'intake', group: 'engine', name: '進氣', view: 'bay', options: [
    { id: 'oem', name: '原廠風箱', note: '安靜，低轉順。' },
    { id: 'panel', name: '高流量風隔', note: '直上，高轉多少少氣。', fx: all(gain([[2000, 0, 0], [5000, .5, .5], [8000, .9, 1]]), s => { s.sound.intake += .12; }) },
    { id: 'cai', name: '碳纖冷風箱', note: '引入車頭凍風，VTEC 後進氣聲好明顯。', fx: all(gain([[2000, -.5, -.5], [4500, 1, 1], [6500, 1.9, 2], [8400, 2.4, 2.6]]), kg(-1.5, 1), s => { s.sound.intake += .4; }) },
  ] },
  { id: 'header', group: 'engine', name: '頭段', view: 'bay', options: [
    { id: 'oem', name: '原廠 4-2-1 雙層頭段', note: '不鏽鋼 Dual manifold。' },
    { id: 'h421', name: '大口徑 4-2-1', note: '中段最着數，山路啱用。', fx: all(gain([[1500, 1, 1], [3500, 3, 2.5], [5500, 3, 3], [8400, 2, 2.2]]), kg(-3, .95), s => { s.sound.exhaust += .1; }) },
    { id: 'h41', name: '賽道 4-1', note: '低轉薄，6,500 rpm 以上先發揮。', fx: all(gain([[1500, -2.5, -2.5], [3500, -1.5, -1.5], [5500, 1, 1.2], [7000, 2.5, 2.8], [8800, 3.2, 4]]), kg(-4, .95), s => { s.sound.exhaust += .18; s.sound.rasp += .25; }) },
  ] },
  { id: 'exhaust', group: 'engine', name: '尾喉', view: 'rear', options: [
    { id: 'oem', name: '原廠雙尾鼓', note: '左右各一個尾咀。' },
    { id: 'cat60', name: '60 mm 不鏽鋼雙出', note: '聲沉，日用唔嘈。', fx: all(gain([[2000, 0, 0], [4500, .8, .8], [6500, 1.2, 1.2], [8400, 1.4, 1.5]]), kg(-6, .25), s => { s.sound.exhaust += .3; }) },
    { id: 'ti70', name: '70 mm 鈦合金直喉', note: '輕 14 kg，高轉響亮。', fx: all(gain([[2000, -1, -1], [4500, .6, .6], [6500, 1.8, 1.8], [8600, 2.4, 2.7]]), kg(-14, .25), s => { s.sound.exhaust += .65; s.sound.rasp += .35; }) },
  ] },
  { id: 'cams', group: 'engine', name: '凸輪軸', view: 'bay', options: [
    { id: 'oem', name: '原廠凸輪軸', note: '低轉、高轉各一組波峰。' },
    { id: 'st2', name: 'Stage 2', note: '高轉更長氣，要配可程式 ECU 開高斷油。', fx: gain([[1500, -1, -4], [4500, .5, -1.5], [6000, .5, .5], [7000, 0, 1.6], [8000, 0, 2.8], [8400, 0, 5], [8800, 0, 9], [9200, 0, 15], [10000, 0, 24]]) },
    { id: 'st3', name: 'Stage 3 賽車', note: '要配可程式 ECU 開高斷油先有用，慢車抖。', fx: all(gain([[1500, -7, -10], [4500, -3, -5], [6000, 0, -.5], [7000, 0, 1.6], [8000, 0, 3.4], [8400, 0, 7], [8800, 0, 14], [9200, 0, 25], [10000, 0, 42]]), s => { s.engine.idle = 1000; s.engine.lope = 1; }) },
  ] },
  { id: 'base', group: 'engine', name: '引擎本體', view: 'bay', options: [
    { id: 'oem', name: '原廠 K20A', note: '86.0 × 86.0 mm，壓縮比 11.5。' },
    { id: 'na', name: '12.5:1 鍛造活塞＋磨氣道', note: '自然吸氣路線，可以安全轉到 9,000。', fx: all(gain([[1500, 3.5, 3.5], [5000, 4, 4], [8400, 4, 4.2]]), s => { s.engine.safeRpm = 9200; }) },
    { id: 'k24', name: 'K24 中缸 2.4 L', note: '2,354 cc 配原廠 K20A 頭，全段扭力大增，8,200 rpm 前轉波。', fx: all(gain([[1500, 21, 21], [4500, 21, 21], [6500, 19.5, 19.5], [7500, 16, 16], [8500, 9, 9]]), kg(9, 1), s => { s.engine.disp = 2354; s.engine.safeRpm = 8300; s.engine.limiter = Math.min(s.engine.limiter, 8200); s.engine.inertia += .012; s.sound.depth += .35; }) },
  ] },
  { id: 'boost', group: 'engine', name: '增壓', view: 'bay', options: [
    { id: 'none', name: '自然吸氣', note: '反應最直接。' },
    { id: 'sc', name: '離心式 Supercharger 0.45 bar', note: '轉數越高增壓越大，似大排氣量 NA。', fx: all(kg(16, 1), s => { s.engine.boost = { type: 'sc', max: .45, rpm: s.engine.limiter, gain: .82 }; s.sound.whine = .55; }) },
    { id: 'turbo', name: 'Turbo 0.7 bar', note: '3,500 rpm 起上氣，前轆好考極限，記住強化極子。', fx: all(kg(20, 1), s => { s.engine.boost = { type: 'turbo', max: .7, spool: 3500, tau: .38, gain: .8 }; s.sound.turbo = .8; s.sound.exhaust -= .1; }) },
  ] },
  { id: 'ecu', group: 'engine', name: 'ECU', view: 'bay', options: [
    { id: 'oem', name: '原廠 ECU', note: 'VTEC 6,000、斷油 8,400、限速 180 km/h。' },
    { id: 'map', name: '可程式 ECU', note: '解開 180 限速，可自訂 VTEC 及斷油轉數。', fx: all(gain([[1500, 1, 1], [5000, 1.6, 1.6], [8000, 1.6, 1.7]]), s => { s.speedLimit = Infinity; s.engine.tunable = true; }) },
  ] },
  { id: 'flywheel', group: 'engine', name: '飛輪', view: 'under', options: [
    { id: 'oem', name: '原廠飛輪', note: '易起步，轉數落得慢。' },
    { id: 'light', name: '4.5 kg 鉻鉬輕量飛輪', note: '補油升轉快好多，但起步易死火。', fx: all(kg(-4, 1), s => { s.engine.inertia -= .045; }) },
  ] },

  // ───────── drivetrain
  { id: 'clutch', group: 'drive', name: '極子', view: 'under', options: [
    { id: 'oem', name: '原廠極子', note: '咬合位闊，容易控制。' },
    { id: 'sport', name: '強化單片', note: '頂到 520 N·m，咬合位窄啲。', fx: s => { s.clutch.cap = 520; s.clutch.pow = 2.4; s.clutch.free = .60; s.clutch.full = .26; s.clutch.heatCap = 900; } },
    { id: 'twin', name: '雙片金屬', note: '頂到 850 N·m，咬合位得一線，好考腳法。', fx: all(kg(2, 1), s => { s.clutch.cap = 850; s.clutch.pow = 1.7; s.clutch.free = .56; s.clutch.full = .36; s.clutch.heatCap = 1500; s.clutch.hot = 420; }) },
  ] },
  { id: 'final', group: 'drive', name: '尾牙', view: 'under', options: [
    { id: 'oem', name: '4.764 原廠', note: '100 km/h 六波約 2,950 rpm。' },
    { id: 'short', name: '5.062 加速比', note: '每波都短啲，加速猛啲。', fx: s => { s.final = 5.062; } },
    { id: 'long', name: '4.389 長尾牙', note: '高速轉數低，配增壓啱用。', fx: s => { s.final = 4.389; } },
  ] },
  { id: 'lsd', group: 'drive', name: 'LSD', view: 'under', options: [
    { id: 'oem', name: '原廠 Helical', note: '扭力感應，順滑。' },
    { id: 'plate', name: '1.5 way 機械式', note: '出彎拉頭力強，鬆油時車身更穩。', fx: s => { s.lsd = { tbr: 4.2, coast: 2.2, preload: 70 }; } },
  ] },
  { id: 'shifter', group: 'drive', name: '波棍機構', view: 'cabin', options: [
    { id: 'oem', name: '原廠行程', note: '' },
    { id: 'short', name: '短行程波棍', note: '自動極子模式轉波快約 25%。', fx: s => { s.shiftTime *= .75; } },
  ] },

  // ───────── chassis
  { id: 'susp', group: 'chassis', name: '避震', view: 'under', options: [
    { id: 'oem', name: '原廠避震', note: '硬度同車高都係原廠值。' },
    { id: 'spring', name: '短彈簧 −30 mm', note: '重心低啲，側傾少啲。', fx: s => { s.susp.drop = .030; s.cgHeight -= .024; s.susp.kF *= 1.3; s.susp.kR *= 1.3; s.susp.camF -= .6; s.susp.camR -= .7; } },
    { id: 'coil', name: '絞牙避震', note: '車高、軟硬、前後 camber 任調。', fx: s => { s.susp.adjustable = true; s.susp.kF *= 1.9; s.susp.kR *= 1.9; s.susp.zeta = .55; } },
  ] },
  { id: 'arb', group: 'chassis', name: '防傾桿', view: 'under', options: [
    { id: 'oem', name: '原廠', note: '' },
    { id: 'rear', name: '後防傾桿加粗', note: '減推頭，車尾靈活啲。', fx: s => { s.susp.arbR *= 1.9; } },
    { id: 'both', name: '前後加粗', note: '側傾大減，平衡同原廠差唔多。', fx: s => { s.susp.arbF *= 1.55; s.susp.arbR *= 1.9; } },
  ] },
  { id: 'brace', group: 'chassis', name: '頂巴', view: 'bay', options: [
    { id: 'none', name: '原廠前頂巴', note: 'Euro R 出廠已經有一條。' },
    { id: 'alu', name: '加粗鋁合金前頂巴', note: '藍色塔座，入彎反應直接啲。', fx: all(kg(1, 1), s => { s.susp.arbF *= 1.04; s.tyre.alphaP *= .985; }) },
  ] },
  { id: 'tyre', group: 'chassis', name: '車呔', view: 'wheel', options: [
    { id: 'oem', name: '原廠級 215/45R17', note: '' },
    { id: 'sport', name: '高性能街呔 225/45R17', note: '濕乾都有返咁上下抓地力。', fx: s => { s.tyre.mu *= 1.1; s.tyre.w = 225; s.tyre.alphaP *= .94; } },
    { id: 'semi', name: '半熱熔 225/45R17', note: '乾地極貼，滾動阻力大啲。', fx: s => { s.tyre.mu *= 1.27; s.tyre.w = 225; s.tyre.alphaP *= .86; s.tyre.crr *= 1.15; } },
  ] },
  { id: 'brake', group: 'chassis', name: '迫力', view: 'wheel', options: [
    { id: 'oem', name: '原廠 300 mm', note: '前單活塞浮動鮑魚。落斜狂踩會熱衰退。' },
    { id: 'pad', name: '運動迫力皮＋鋼喉', note: '耐熱到約 600 °C，腳感實淨。', fx: s => { s.brake.fade = 600; s.brake.torque *= 1.08; } },
    { id: 'bbk4', name: '四活塞鮑魚＋300 mm 劃線碟', note: '輕過原廠，制動力同散熱都好啲。', fx: all(kg(-5, 1), s => { s.brake.fade = 640; s.brake.torque *= 1.22; s.brake.heatF *= 1.1; s.brake.cool *= 1.2; }) },
    { id: 'bbk6', name: '六活塞鮑魚＋330 mm 大碟', note: '賽道連續重煞都唔怕。', fx: all(kg(3, 1), s => { s.brake.fade = 700; s.brake.torque *= 1.38; s.brake.heatF *= 1.35; s.brake.cool *= 1.4; }) },
  ] },

  // ───────── wheels
  { id: 'wheel', group: 'wheels', name: '車轆款式', view: 'wheel', options: [
    { id: 'oem', name: '原廠 17×7 五支雙幅', note: '' },
    { id: 'six', name: '17×7.5 六幅鍛造', note: '每隻約 7.4 kg。', fx: wheel(7.4, 7.5, 17) },
    { id: 'twelve', name: '17×8 十二幅輕量', note: '每隻約 7.3 kg。', fx: wheel(7.3, 8, 17) },
    { id: 'ten', name: '17×8 十幅鍛造', note: '每隻約 6.9 kg。', fx: wheel(6.9, 8, 17) },
    { id: 'y5', name: '18×8.5 五組 Y 幅', note: '每隻約 8.6 kg。', fx: wheel(8.6, 8.5, 18) },
    { id: 'mesh', name: '18×8 網幅', note: '每隻約 9.4 kg，靚但重啲。', fx: wheel(9.4, 8, 18) },
  ] },
  { id: 'wheelColour', group: 'wheels', name: '轆色', view: 'wheel', swatch: true, options: [
    { id: 'silver', name: '原廠銀', c: '#b9bcc0' },
    { id: 'white', name: '白', c: '#eeeeea' },
    { id: 'bronze', name: '古銅', c: '#7a5a34' },
    { id: 'gun', name: '槍灰', c: '#4b4f55' },
    { id: 'black', name: '啞黑', c: '#1b1c1e' },
    { id: 'gold', name: '金', c: '#b08a3a' },
  ] },
  { id: 'caliper', group: 'wheels', name: '鮑魚色', view: 'wheel', swatch: true, options: [
    { id: 'raw', name: '原廠灰', c: '#7d8186' },
    { id: 'red', name: '紅', c: '#c4121f' },
    { id: 'blue', name: '藍', c: '#1d4fa8' },
    { id: 'yellow', name: '黃', c: '#e4b400' },
    { id: 'black', name: '黑', c: '#1c1d1f' },
  ] },

  // ───────── body
  { id: 'paint', group: 'body', name: '車身顏色', view: 'side', swatch: true, options: [
    { id: 'black', name: '黑', note: 'Nighthawk Black Pearl，B-92P。', c: '#0b0c0e' },
    { id: 'white', name: '白', note: 'Premium White Pearl，NH-624P。', c: '#f3f2ee' },
  ] },
  { id: 'lip', group: 'body', name: '頭唇', view: 'front', options: [
    { id: 'oem', name: '原廠泵把', note: '' },
    { id: 'kit', name: '同色前包圍', note: '下半截換上落地式包圍，連橢圓霧燈。', fx: s => { s.aero.clF += .035; s.aero.cd -= .003; } },
    { id: 'carbon', name: '碳纖分流板', note: '前軸下壓力多啲。', fx: s => { s.aero.clF += .09; s.aero.cd += .006; } },
  ] },
  { id: 'skirt', group: 'body', name: '裙腳', view: 'side', options: [
    { id: 'oem', name: '原廠門檻飾板', note: '' },
    { id: 'kit', name: '同色裙腳', note: '' },
    { id: 'carbon', name: '碳纖裙腳', note: '' },
  ] },
  { id: 'rearlip', group: 'body', name: '尾唇', view: 'rear', options: [
    { id: 'oem', name: '原廠後泵把', note: '' },
    { id: 'kit', name: '同色後包圍', note: '兩邊開位，尾喉外露。', fx: s => { s.aero.clR += .015; } },
    { id: 'carbon', name: '碳纖擴散器', note: '', fx: s => { s.aero.clR += .05; s.aero.cd -= .003; } },
    { id: 'arch', name: '同色下擾流', note: '凸線圍住成個車尾，尾喉喺圓拱位出。', fx: s => { s.aero.clR += .01; } },
  ] },
  { id: 'wing', group: 'body', name: '尾翼', view: 'rear', options: [
    { id: 'oem', name: '無尾翼', note: '' },
    { id: 'lip', name: '鴨尾', note: '貼住尾箱蓋。', fx: s => { s.aero.clR += .05; s.aero.cd += .004; } },
    { id: 'mid', name: '同色高腳尾翼', note: '', fx: all(kg(3, 0), s => { s.aero.clR += .11; s.aero.cd += .012; }) },
    { id: 'gt', name: '碳纖 GT 尾翼', note: '高速彎貼地好多，直路慢少少。', fx: all(kg(5, 0), s => { s.aero.clR += .30; s.aero.cd += .035; }) },
    { id: 'edge', name: '尾箱唇', note: '薄薄一條，貼住尾箱蓋邊。', fx: s => { s.aero.clR += .025; s.aero.cd += .001; } },
  ] },
  { id: 'hood', group: 'body', name: '車頭蓋', view: 'front', options: [
    { id: 'oem', name: '原廠鋼蓋', note: '' },
    { id: 'carbon', name: '碳纖', note: '輕約 7 kg。', fx: kg(-7, .95) },
    { id: 'vent', name: '碳纖開孔', note: '輕約 6 kg，散熱好啲。', fx: all(kg(-6, .95), s => { s.aero.clF += .015; }) },
  ] },
  { id: 'badge', group: 'body', name: 'H 標', view: 'front', options: [
    { id: 'chrome', name: '原廠鍍鉻', note: '' },
    { id: 'red', name: '紅底 H 標', note: '' },
    { id: 'accord', name: '紅底 H 標＋ACCORD 字', note: 'ACCORD 字喺右尾燈上面，冇 euroR 字。' },
  ] },
  { id: 'lamp', group: 'body', name: '頭燈色溫', view: 'front', swatch: true, options: [
    { id: 'hid', name: '4300K 原廠', c: '#fff3dc' },
    { id: 'cool', name: '6000K 白', c: '#e4eeff' },
    { id: 'yellow', name: '3000K 黃', c: '#ffd35a' },
  ] },
  { id: 'visor', group: 'body', name: '晴雨擋', view: 'side', options: [
    { id: 'none', name: '無', note: '' },
    { id: 'smoke', name: '煙燻晴雨擋', note: '' },
  ] },
  { id: 'tint', group: 'body', name: '後窗貼膜', view: 'side', options: [
    { id: 'none', name: '原廠綠玻璃', note: '' },
    { id: 'mid', name: '中色', note: '' },
    { id: 'dark', name: '深色', note: '' },
  ] },

  // ───────── cabin
  { id: 'seat', group: 'cabin', name: '前座椅', view: 'cabin', options: [
    { id: 'oem', name: '原廠 Recaro', note: '' },
    { id: 'bucket', name: '全桶椅一對', note: '輕約 18 kg，坐低少少。', fx: all(kg(-18, .5), s => { s.cgHeight -= .003; }) },
  ] },
  { id: 'steer', group: 'cabin', name: '軚環', view: 'cabin', options: [
    { id: 'oem', name: '原廠 Momo', note: '' },
    { id: 'suede', name: '330 mm 反毛皮三幅', note: '' },
  ] },
  { id: 'knob', group: 'cabin', name: '波棍頭', view: 'cabin', swatch: true, options: [
    { id: 'alu', name: '原廠鋁', c: '#c9ccd0' },
    { id: 'white', name: '白色圓波', c: '#f2f2ee' },
    { id: 'black', name: '黑色皮', c: '#202124' },
    { id: 'ti', name: '燒藍鈦', c: '#5b6fb5' },
  ] },
  { id: 'strip', group: 'cabin', name: '減重', view: 'cabin', options: [
    { id: 'none', name: '原廠內籠', note: '' },
    { id: 'rear', name: '拆後座', note: '減約 22 kg。', fx: kg(-22, .15) },
    { id: 'race', name: '拆隔音＋半籠', note: '淨減約 48 kg，車廂嘈好多。', fx: all(kg(-48, .45), s => { s.sound.cabin = 1; }) },
  ] },
  { id: 'audio', group: 'cabin', name: '中控', view: 'cabin', options: [
    { id: 'oem', name: '原廠音響', note: '' },
    { id: 'screen', name: '雙 DIN 螢幕', note: '' },
  ] },
  { id: 'gauge', group: 'cabin', name: '錶板', view: 'cabin', options: [
    { id: 'oem', name: '原廠紅光錶', note: '' },
    { id: 'sweep', name: '開機掃針', note: '開匙嗰下，啲針行到盡再返零。' },
  ] },

  // newer parts go at the end: shared links count parts by position
  { id: 'fog', group: 'body', name: '霧燈色', view: 'front', swatch: true, options: [
    { id: 'white', name: '白', c: '#ffe9c4' },
    { id: 'yellow', name: '黃', c: '#ffbe1c' },
  ] },
];

function wheel(mass, width, rim) {
  return s => {
    const d = mass - 9.6;                                        // stock wheel taken as 9.6 kg
    s.mass += 4 * d;
    s.wheelInertia += d * .175 * .175;
    s.tyre.mu *= 1 + (width - 7) * .012;
    s.rim = rim; s.rimWidth = width;
  };
}

// sliders that unlock with the right part
export const TUNE = [
  { id: 'vtec', name: 'VTEC 轉數', unit: 'rpm', min: 4500, max: 6500, step: 100, def: 6000, needs: ['ecu', 'map'], fx: (s, v) => { s.engine.vtec = v; } },
  { id: 'limiter', name: '斷油轉數', unit: 'rpm', min: 7800, max: 9200, step: 100, def: 8400, needs: ['ecu', 'map'], fx: (s, v) => { s.engine.limiter = v; } },
  { id: 'drop', name: '降低車身', unit: 'mm', min: 0, max: 60, step: 5, def: 35, needs: ['susp', 'coil'], fx: (s, v) => { s.susp.drop = v / 1000; s.cgHeight -= v / 1000 * .8; } },
  { id: 'stiff', name: '軟硬', unit: '段', min: 1, max: 10, step: 1, def: 5, needs: ['susp', 'coil'], fx: (s, v) => { const k = .75 + v * .05; s.susp.kF *= k; s.susp.kR *= k; } },
  { id: 'camF', name: '前 camber', unit: '°', min: -4, max: 0, step: .25, def: -1.5, needs: ['susp', 'coil'], fx: (s, v) => { s.susp.camF = v; } },
  { id: 'camR', name: '後 camber', unit: '°', min: -3.5, max: 0, step: .25, def: -1.5, needs: ['susp', 'coil'], fx: (s, v) => { s.susp.camR = v; } },
];

export const PRESETS = [
  { id: 'stock', name: '原廠', note: '出廠嘅樣，留嚟做對比。', parts: {} },
  { id: 'kit', name: '包圍街車', note: '落地包圍、絞牙、18 吋 Y 幅轆。', parts: { intake: 'panel', exhaust: 'cat60', susp: 'coil', brace: 'alu', tyre: 'sport', brake: 'pad', caliper: 'red', wheel: 'y5', wheelColour: 'black', lip: 'kit', skirt: 'kit', rearlip: 'kit', visor: 'smoke', badge: 'red', audio: 'screen', gauge: 'sweep' }, tune: { drop: 35, stiff: 5, camF: -1.5, camR: -1.5 } },
  { id: 'street', name: '街車', note: '短彈簧、六幅轆、60 mm 雙出。', parts: { intake: 'panel', exhaust: 'cat60', susp: 'spring', tyre: 'sport', brake: 'pad', wheel: 'six', wheelColour: 'white', lip: 'kit', wing: 'lip', badge: 'red', shifter: 'short' } },
  { id: 'touge', name: '山路', note: 'VTEC 早開、加速尾牙、四活塞。', parts: { intake: 'cai', header: 'h421', exhaust: 'cat60', ecu: 'map', flywheel: 'light', clutch: 'sport', final: 'short', susp: 'coil', arb: 'rear', tyre: 'sport', brake: 'bbk4', caliper: 'red', wheel: 'ten', wheelColour: 'bronze', lip: 'kit', skirt: 'kit', rearlip: 'kit', wing: 'lip', badge: 'red', shifter: 'short', knob: 'white' }, tune: { vtec: 5400, limiter: 8600, drop: 35, stiff: 5, camF: -2, camR: -1.5 } },
  { id: 'track', name: '賽道 NA', note: 'Stage 3 凸輪、機械 LSD、GT 尾翼。', parts: { intake: 'cai', header: 'h41', exhaust: 'ti70', cams: 'st3', base: 'na', ecu: 'map', flywheel: 'light', clutch: 'sport', final: 'short', lsd: 'plate', susp: 'coil', arb: 'both', tyre: 'semi', brake: 'bbk6', caliper: 'yellow', wheel: 'twelve', wheelColour: 'gun', lip: 'carbon', skirt: 'carbon', rearlip: 'carbon', wing: 'gt', hood: 'vent', badge: 'red', seat: 'bucket', steer: 'suede', strip: 'race', shifter: 'short', knob: 'white' }, tune: { vtec: 5600, limiter: 9000, drop: 45, stiff: 8, camF: -3.25, camR: -2.25 } },
  { id: 'k24', name: 'K24 大扭力', note: '2.4 公升中缸，扭力行先。', parts: { intake: 'cai', header: 'h421', exhaust: 'cat60', cams: 'st2', base: 'k24', ecu: 'map', clutch: 'sport', lsd: 'plate', susp: 'coil', arb: 'rear', tyre: 'sport', brake: 'bbk4', caliper: 'red', wheel: 'six', wheelColour: 'bronze', lip: 'kit', wing: 'lip', badge: 'red', shifter: 'short' }, tune: { vtec: 5000, limiter: 8200, drop: 35, stiff: 5, camF: -2, camR: -1.5 } },
  { id: 'turbo', name: 'Turbo', note: '0.7 bar，雙片極子配長尾牙。', parts: { intake: 'cai', header: 'oem', exhaust: 'ti70', boost: 'turbo', ecu: 'map', clutch: 'twin', final: 'long', lsd: 'plate', susp: 'coil', arb: 'both', tyre: 'semi', brake: 'bbk6', caliper: 'red', wheel: 'mesh', wheelColour: 'gun', lip: 'carbon', skirt: 'carbon', rearlip: 'carbon', wing: 'mid', hood: 'vent', badge: 'red', shifter: 'short' }, tune: { vtec: 5500, limiter: 8400, drop: 40, stiff: 7, camF: -2.5, camR: -1.75 } },
];

export const stockBuild = () => ({
  parts: Object.fromEntries(PARTS.map(p => [p.id, p.options[0].id])),
  tune: Object.fromEntries(TUNE.map(t => [t.id, t.def])),
  plate: 'CL 7', plateStyle: 'square',
});
export const presetBuild = (id, plate = 'CL 7') => {
  const p = PRESETS.find(p => p.id === id), b = stockBuild();
  Object.assign(b.parts, p.parts); Object.assign(b.tune, p.tune || {}); b.plate = plate;
  return b;
};
export const optionOf = (build, id) => {
  const p = PARTS.find(p => p.id === id);
  return p.options.find(o => o.id === build.parts[id]) || p.options[0];
};
