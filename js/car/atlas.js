// Everything on the car that carries lettering or print, drawn into one texture.
import * as THREE from '../../vendor/three/three.module.min.js';

const SIZE = 1024;
const R = {
  plateF: [0, 0, 512, 110], plateR: [0, 114, 512, 110], euroR: [0, 230, 420, 84], accord: [0, 320, 420, 64], cover: [0, 390, 512, 110],
  recaro: [0, 506, 256, 52], knob: [520, 0, 140, 140], audio: [520, 146, 500, 220], hvac: [520, 372, 500, 170], srs: [264, 506, 160, 40], momo: [264, 556, 160, 40], ecu: [430, 506, 86, 40],
  ebrake: [430, 550, 80, 80], plateFs: [0, 660, 440, 220], plateRs: [450, 660, 440, 220], screen: [0, 886, 248, 136],
};
const COND = '"Barlow Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

export function makeAtlas(plate = 'CL 7') {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let text = plate;
  const at = (n, f) => { const [x, y, w, h] = R[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h); g.translate(x, y); f(w, h); g.restore(); };
  const word = (s, x, y, font, fill, align = 'center') => { g.font = font; g.fillStyle = fill; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  // one row on the long plate; the square one puts the letters above the numbers
  const rows = t => { const m = /^([A-Z]{1,3})\s*(\d{1,4})$/.exec(t), i = t.indexOf(' '); return m ? [m[1], m[2]] : i > 0 ? [t.slice(0, i), t.slice(i + 1)] : t.length > 5 ? [t.slice(0, Math.floor(t.length / 2)), t.slice(Math.floor(t.length / 2))] : [t]; };
  const plateArt = (n, bg, two) => at(n, (w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#17181a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 9); g.stroke();
    const R = two ? rows(text) : [text], H = h / R.length;
    R.forEach((t, i) => {
      let s = two ? H * 1.04 : 108; g.font = `600 ${s}px ${COND}`; g.letterSpacing = '5px'; const tw = g.measureText(t).width; if (tw > w - 40) s *= (w - 40) / tw;
      word(t, w / 2 + 2, H * (i + .5) + s * .045 + (two && R.length > 1 ? (i ? -3 : 3) : 0), `600 ${s}px ${COND}`, '#0c0c0d'); g.letterSpacing = '0px';
    });
  });
  const metal = h => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#fbfcfd'); l.addColorStop(.5, '#b9bdc2'); l.addColorStop(.52, '#8c9196'); l.addColorStop(1, '#e6e8ea'); return l; };
  const euro = n => at(n, (w, h) => {
    g.transform(1, 0, -.16, 1, 14, 0); g.letterSpacing = '6px'; word('euro', 130, h / 2 - 2, `600 84px ${COND}`, metal(h)); g.letterSpacing = '0px'; word('R', 262, h / 2 + 3, `700 92px ${COND}`, '#d4101f');
  });
  function draw() {
    plateArt('plateF', '#f4f4f0'); plateArt('plateR', '#f6c70c'); plateArt('plateFs', '#f4f4f0', true); plateArt('plateRs', '#f6c70c', true);
    euro('euroR');
    // ACCORD in wide, square-shouldered letters, drawn as strokes
    at('accord', (w, h) => {
      const C = [[[1, 0], [.14, 0], [0, .16], [0, .84], [.14, 1], [1, 1]]], L = [[[[-.06, 1], [.62, 0], [1, 0], [1, 1]], [[.30, .64], [1, .64]]], C, C, [[[.14, 0], [.86, 0], [1, .16], [1, .84], [.86, 1], [.14, 1], [0, .84], [0, .16], [.14, 0]]], [[[0, 1], [0, 0], [.88, 0], [1, .14], [1, .44], [.88, .58], [0, .58]], [[.5, .58], [1, 1]]], [[[0, 1], [0, 0], [.8, 0], [1, .24], [1, .76], [.8, 1], [0, 1]]]];
      g.transform(1, 0, -.22, 1, 14, 0); g.lineWidth = 9; g.lineJoin = 'miter'; g.strokeStyle = metal(h); L.forEach((ps, i) => ps.forEach(p => { g.beginPath(); p.forEach(([x, y], k) => { const X = 10 + i * 67 + x * 50, Y = 12 + y * 40; k ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); }));
    });
    at('cover', (w, h) => { g.strokeStyle = '#4a4c4e'; g.lineWidth = 3; g.beginPath(); g.roundRect(5, 5, w - 10, h - 10, 12); g.stroke(); word('i-VTEC', w / 2, 40, `700 62px ${COND}`, '#c4121f'); g.lineWidth = 2; g.strokeStyle = '#b3202b'; g.font = `700 32px ${COND}`; g.letterSpacing = '8px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('DOHC', w / 2 + 4, 86); g.letterSpacing = '0px'; });
    at('recaro', (w, h) => { g.letterSpacing = '6px'; word('RECARO', w / 2 + 3, h / 2 + 2, `700 40px ${COND}`, '#d9dadc'); g.letterSpacing = '0px'; });
    at('srs', (w, h) => word('SRS AIRBAG', w / 2, h / 2, `600 26px ${COND}`, '#77797c'));
    at('momo', (w, h) => { g.letterSpacing = '4px'; word('momo', w / 2 + 2, h / 2 - 2, `700 38px ${COND}`, '#85888c'); g.letterSpacing = '0px'; });
    at('ecu', () => {});
    at('ebrake', (w, h) => { word('H', w / 2, h / 2, `700 60px ${COND}`, '#d9dadc'); });
    at('knob', (w, h) => {
      g.strokeStyle = '#1a1b1d'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); for (const x of [35, 70, 105]) { g.moveTo(x, 42); g.lineTo(x, 98); } g.moveTo(35, 70); g.lineTo(122, 70); g.lineTo(122, 98); g.stroke();
      [['1', 35, 26], ['3', 70, 26], ['5', 105, 26], ['2', 35, 116], ['4', 70, 116], ['6', 100, 116], ['R', 124, 116]].forEach(([s, x, y]) => word(s, x, y, `700 24px ${COND}`, '#1a1b1d'));
    });
    at('audio', (w, h) => {
      g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); g.fillStyle = '#0a0b0c'; g.beginPath(); g.roundRect(110, 14, 280, 58, 6); g.fill();
      word('FM1  88.6', 250, 44, `600 34px ${COND}`, '#ff8a3a'); g.fillStyle = '#050506'; g.beginPath(); g.roundRect(100, 86, 300, 12, 6); g.fill();
      for (let i = 0; i < 6; i++) { g.fillStyle = '#26282b'; g.beginPath(); g.roundRect(80 + i * 58, 168, 50, 30, 5); g.fill(); word(String(i + 1), 105 + i * 58, 184, `600 20px ${COND}`, '#c4c7ca'); }
      for (const x of [48, 452]) { g.fillStyle = '#2d2f33'; g.beginPath(); g.arc(x, 60, 34, 0, 7); g.fill(); g.strokeStyle = '#8b8f94'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 46); g.stroke(); }
      for (let i = 0; i < 4; i++) { g.fillStyle = '#26282b'; g.beginPath(); g.roundRect(108 + i * 72, 114, 64, 32, 5); g.fill(); } ['FM', 'AM', 'CD', 'SOUND'].forEach((s, i) => word(s, 140 + i * 72, 131, `600 18px ${COND}`, '#c4c7ca'));
    });
    // aftermarket screen: a map with the route in blue
    at('screen', (w, h) => {
      g.fillStyle = '#0f171c'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; const way = (c, lw, p) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
      g.fillStyle = '#16303a'; g.beginPath(); g.moveTo(176, 0); g.lineTo(248, 0); g.lineTo(248, 70); g.quadraticCurveTo(204, 56, 176, 0); g.fill();
      for (const p of [[[34, 30], [248, 96]], [[96, 0], [70, 136]], [[34, 104], [150, 136]], [[186, 40], [160, 136]], [[34, 66], [120, 0]]]) way('#33424a', 5, p); way('#2aa6e8', 6, [[132, 136], [138, 92], [118, 60], [142, 28], [140, 0]]);
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(135, 88); g.lineTo(144, 108); g.lineTo(135, 103); g.lineTo(126, 108); g.fill();
      g.fillStyle = '#080b0d'; g.fillRect(0, 0, 30, h); for (let i = 0; i < 4; i++) { g.fillStyle = i ? '#4b565d' : '#2aa6e8'; g.beginPath(); g.roundRect(9, 18 + i * 28, 12, 12, 3); g.fill(); }
    });
    at('hvac', (w, h) => {
      g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h);
      for (const x of [90, 410]) { g.fillStyle = '#2f3135'; g.beginPath(); g.arc(x, 85, 60, 0, 7); g.fill(); g.strokeStyle = '#9a9ea3'; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#ff5a3a'; g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 52); g.stroke(); }
      g.fillStyle = '#08090a'; g.beginPath(); g.roundRect(176, 26, 148, 58, 6); g.fill(); word('24.0', 250, 56, `600 44px ${COND}`, '#ff8a3a');
      for (let i = 0; i < 4; i++) { g.fillStyle = '#2c2e32'; g.beginPath(); g.roundRect(172 + i * 40, 102, 34, 30, 5); g.fill(); }
    });
    tex.needsUpdate = true;
  }
  draw();
  document.fonts?.load?.(`600 80px "Barlow Condensed"`).then(() => Promise.all([document.fonts.load(`700 80px "Barlow Condensed"`), document.fonts.load(`500 80px "Barlow Condensed"`)])).then(draw).catch(() => {});
  return {
    tex,
    setPlate(t) { text = t; draw(); },
    // a w × h metre card showing region n, facing +z
    card(n, w, h) {
      const p = new THREE.PlaneGeometry(w, h), u = p.attributes.uv, [x, y, rw, rh] = R[n];
      for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * rw) / SIZE, 1 - (y + (1 - u.getY(i)) * rh) / SIZE);
      return p;
    },
  };
}
