// The menu's little drawings: Route 9 seen from above with the places to join it, and Route Twisk seen from the side.
// Traced from the same survey as the roads themselves. Drawing units: 320 wide.
export const LOOP = 'M160.2 192.1L155.6 190.5L151.7 193.3L141.8 189.4L135.4 189.5L130.4 196.1L127.8 197.2L118.5 192.6L105.9 197.5L94.7 198.7L81.2 209.3L72.8 210L66.9 207.4L57.9 196.4L45.3 194.5L37.8 184.1L30.9 184.9L28.3 183.8L18.3 172.7L14 156.1L18.8 133.7L21 132L32.7 129L36.2 122.1L42.9 116.8L49.2 104.8L60 101.6L67.4 104.4L81.5 106.9L84.8 105.7L89.7 101.5L91.4 98.4L92.5 90L95.1 87.6L101.2 86L106.7 76.9L114.5 47.9L115.4 37.2L117.1 33.3L121.6 29.9L138 24.8L146.8 15.5L154.5 14L190.1 16.8L204 22.6L217.1 33.6L230 39.6L231.9 42.5L232.4 52.5L230.6 61.6L224.2 72.6L231.7 83.9L233.7 90L237.6 93L239.1 97.7L247.9 99.8L257 92.9L259.8 92.4L273.5 100L282.6 100.1L288.7 105.1L291.9 112.2L304 121.1L306 126.4L303 141.8L295.3 148.2L287 162.3L279.2 168.5L269.5 180.7L264.7 181.5L258.4 175.8L255.6 175L225.4 183.5L219.2 181.8L213.3 176.6L209.8 176.3L190.8 184.5L183.2 182.9L174.2 184.4L172.1 186.2L164.5 188.1Z';
// id (js/world/course.js), short name, x, y, which side the name goes, road, limit, what it is good for
export const STARTS = [
  { id: 'tolo', name: '吐露港', x: 294.6, y: 114.2, side: 'l', road: '吐露港公路', lim: 100, note: '四線直路，最平最直，計 0–400 就揀呢度。' },
  { id: 'shatin', name: '沙田', x: 295.3, y: 148.2, side: 'l', road: '大埔公路－沙田段', lim: 80, note: '四線，喺彭福公園附近上路。' },
  { id: 'tunnel', name: '城門隧道', x: 261, y: 178.2, side: 'b', road: '城門隧道公路', lim: 80, note: '上斜入隧道，再落象鼻山路去荃灣。' },
  { id: 'tsuenwan', name: '荃灣', x: 148.1, y: 192.4, side: 't', road: '屯門公路', lim: 70, note: '由荃灣沿海邊去汀九、深井。' },
  { id: 'shamtseng', name: '深井', x: 111.3, y: 195.6, side: 't', road: '屯門公路', lim: 80, note: '三線，沿海去小欖、掃管笏。' },
  { id: 'tuenmun', name: '屯門', x: 16.1, y: 144.2, side: 'r', road: '屯門公路', lim: 70, note: '穿過屯門市區，去藍地、元朗。' },
  { id: 'yuenlong', name: '元朗', x: 68.1, y: 104.6, side: 'b', road: '元朗公路', lim: 80, note: '三線，貼住元朗市南邊行。' },
  { id: 'santin', name: '新田', x: 107.7, y: 73.3, side: 'l', road: '新田公路', lim: 100, note: '三線直路，一路上到落馬洲。' },
  { id: 'fanling', name: '粉嶺', x: 155.9, y: 14.1, side: 'b', road: '粉嶺公路', lim: 100, note: '三線，經上水、粉嶺落大埔。' },
];
// height against distance: the ground line, then the places along it [x, y, name, metres above sea level]
export const HILL = { line: 'M10 79.8L21.6 79.5L38.5 71.1L53.2 65L63.8 62.7L75.4 57.7L89.1 56.5L107 47.8L109.1 47.1L115.5 47.3L122.8 44.3L128.1 43.3L145 35.5L158.7 30.5L173.5 23.1L180.9 22L183 22.2L205.1 31.8L211.4 33.2L234.6 42L286.3 67.9L309.5 76.9', at: [[10, 79.8, '荃灣', 33], [126, 43.9, '川龍', 309], [181.6, 22, '荃錦坳', 478], [309.5, 76.9, '石崗', 55]] };
