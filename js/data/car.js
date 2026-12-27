// Honda Accord Euro R (CL7) as it left the factory.
// `src` says how solid each figure is:
//   honda  - Honda fact book and news release of October 2002, Honda Japan auto-archive spec sheet
//   press  - car history site (Meisha, https://meisha.co.jp/?p=22059)
//   tsx    - Honda spec sheet for the sister car (2004 Acura TSX, CL9, manual)
//   parts  - replacement-part catalogues (Brembo etc.)
//   est    - my estimate, tuned so the simulated car matches published test figures

export const CAR = {
  name: 'Honda Accord Euro R',
  code: 'CL7',

  // body, metres and kilograms
  length: 4.665, width: 1.760, height: 1.450,
  wheelbase: 2.670, trackF: 1.515, trackR: 1.515,
  clearance: 0.150,
  mass: 1390,
  driver: 70,
  frontShare: 0.615,
  cgHeight: 0.545,
  yawInertia: 2380,
  cd: 0.28, area: 2.15,

  // engine
  engine: 'K20A DOHC i-VTEC',
  displacement: 1998, bore: 86.0, stroke: 86.0, compression: 11.5,
  powerPS: 220, powerRpm: 8000, torqueNm: 206, torqueRpm: 6000,
  vtecRpm: 6000, limiter: 8400, idle: 800,

  // gearbox
  gears: [3.266, 2.130, 1.517, 1.147, 0.921, 0.738],
  reverse: 3.583,
  final: 4.764,

  // chassis
  steerRatio: 14.8, steerLock: 33,             // road-wheel degrees at full lock
  tyre: { w: 215, a: 45, r: 17, load: '87W' },
  wheel: { w: 7.0, r: 17, offset: 55, pcd: '5×114.3' },
  brakeF: { d: 0.300, t: 0.025, vented: true },
  brakeR: { d: 0.260, t: 0.010, vented: false },
  topSpeedLimiter: 180,
};

// rolling radius from the tyre size, metres (loaded radius is a touch smaller)
export const tyreRadius = (w, a, r) => (r * 25.4 / 2 + w * a / 100) / 1000;

// where a figure comes from when it is not Honda's own for this car
export const FROM = { press: '車史網站', parts: '零件目錄', tsx: '北美 TSX' };
// The spec sheet shown in the app: [label, value, source]
export const SHEET = [
  ['型號', 'CL7 (LA-CL7 / ABA-CL7)', 'honda'],
  ['開售', '2002 年 12 月 10 日', 'honda'],
  ['長 × 闊 × 高', '4,665 × 1,760 × 1,450 mm', 'honda'],
  ['軸距', '2,670 mm', 'honda'],
  ['輪距 前 / 後', '1,515 / 1,515 mm', 'honda'],
  ['最低離地', '150 mm', 'honda'],
  ['車重', '1,390 kg，5 座位', 'honda'],
  ['引擎', 'K20A 直四 DOHC i-VTEC', 'honda'],
  ['排氣量', '1,998 cc（86.0 × 86.0 mm）', 'honda'],
  ['壓縮比', '11.5 : 1', 'honda'],
  ['最大馬力', '220 PS / 8,000 rpm', 'honda'],
  ['最大扭力', '206 N·m / 6,000 rpm', 'honda'],
  ['油缸', '65 公升，高級無鉛', 'honda'],
  ['10·15 模式油耗', '11.8 km/L', 'honda'],
  ['波箱', '6 前速棍波', 'honda'],
  ['齒比 1–3', '3.266 / 2.130 / 1.517', 'honda'],
  ['齒比 4–6', '1.147 / 0.921 / 0.738', 'honda'],
  ['後波 / 尾牙', '3.583 / 4.764', 'honda'],
  ['波棍行程', '50 mm', 'press'],
  ['差速器', '扭力感應式 Helical LSD', 'press'],
  ['懸掛', '前雙搖臂、後五連桿雙搖臂', 'honda'],
  ['車頭頂巴', '標準裝備', 'honda'],
  ['車呔', '215/45R17 87W', 'honda'],
  ['車轆', '17 × 7JJ +55，5 × 114.3', 'parts'],
  ['前迫力', '300 mm 通風碟', 'parts'],
  ['後迫力', '260 mm 實心碟', 'tsx'],
  ['軚', '電動助力，最小迴轉半徑 5.4 m', 'honda'],
  ['軚比', '14.8 : 1', 'tsx'],
  ['風阻 Cd', '0.26（房車基本型）', 'honda'],
  ['車廂', 'Recaro 桶椅、Momo 真皮軚環、鋁波棍頭', 'honda'],
];
