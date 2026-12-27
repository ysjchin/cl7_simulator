import * as THREE from '../../vendor/three/three.module.min.js';
import { TAIL } from './body.js';

// Shade that falls on the car alone: a tunnel, a bridge, a row of trees. One pair of numbers shared by every part of it
export const LIGHT = { uSun: { value: 1 }, uSky: { value: 1 } };
const shaded = sh => {
  Object.assign(sh.uniforms, LIGHT); const body = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= uSun;').replace('irradiance += getHemisphereLightIrradiance(', 'irradiance += uSky * getHemisphereLightIrradiance(');
  sh.fragmentShader = 'uniform float uSun, uSky;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', body);
};
const std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o);

function canvasTex(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(...repeat); t.anisotropy = 4; return t;
}
// honeycomb as an alpha mask, one cell pattern = 30 × 52 mm
const comb = () => canvasTex(120, 208, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
  const hex = (x, y, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
  const r = 57; for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) hex(x, y, r);
}, { srgb: false, repeat: [1 / .030, 1 / .052] });
const weave = () => canvasTex(64, 64, (g, w) => {
  g.fillStyle = '#16171a'; g.fillRect(0, 0, w, w); const s = w / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const up = ((i + j) & 3) < 2, d = g.createLinearGradient(i * s, j * s, up ? i * s : (i + 1) * s, up ? (j + 1) * s : j * s); d.addColorStop(0, '#1b1d20'); d.addColorStop(.5, up ? '#3a3d42' : '#26282c'); d.addColorStop(1, '#1b1d20'); g.fillStyle = d; g.fillRect(i * s, j * s, s, s); }
}, { repeat: [1 / .05, 1 / .05] });

// texture laid out in skin coordinates: u along the car, z up, both in mm
const skinTex = (u0, u1, z0, z1, k, draw) => {
  const t = canvasTex(Math.round((u1 - u0) * k), Math.round((z1 - z0) * k), (g, w, h) => { g.setTransform(k, 0, 0, -k, -u0 * k, z1 * k); draw(g, [u0, u1, z0, z1]); });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1000 / (u1 - u0), 1000 / (z1 - z0)); t.offset.set(-u0 / (u1 - u0), -z0 / (z1 - z0)); t.anisotropy = 8; return t;
};
// rear lamp, seen flat: reflector tip, smoked indicator window, a shaded round and a bright one, the clear reversing
// round and the red wedge at the inner end
const tailArt = () => skinTex(4784, 5584, 765, 925, 2.2, (g, [u0, u1, z0, z1]) => {
  const rnd = (i, k) => Math.abs(Math.sin(i * k + 1.7) * 43758.5) % 1, dot = (u, z, w, h, a, c) => { g.save(); g.translate(u, z); g.rotate(a); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); };
  const path = p => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }, line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const l = g.createLinearGradient(0, 912, 0, 786); for (const [t, c] of [[0, '#2c0308'], [.12, '#5e0912'], [.5, '#7c0c17'], [.88, '#5c0811'], [1, '#2c0308']]) l.addColorStop(t, c); g.fillStyle = l; g.fillRect(u0, z0, u1 - u0, z1 - z0);
  g.fillStyle = 'rgba(206,44,54,.30)'; g.fillRect(5246, z0, u1 - 5246, z1 - z0);
  // light caught along the edges of the housing
  g.lineCap = 'round'; line('#ff4a3a', 3.4, [5046, 899], [5104, 900]); line('#e8332c', 3, [5011, 802], [5118, 804]); line('#ff5a3c', 3.6, [5120, 799], [5204, 800]); line('#c81d25', 2.4, [5262, 798], [5420, 795]); line('#e02a2e', 3, [5262, 888], [5284, 902]);
  // reflector tip: fine square grid behind a dark frame
  path([[4790, 789], [4850, 832], [4890, 860], [4946, 893], [5004, 897], [4996, 797]]); g.fillStyle = '#34050b'; g.fill();
  g.save(); path(TAIL.tip); { const w = g.createLinearGradient(4838, 800, 4990, 870); w.addColorStop(0, '#a90f19'); w.addColorStop(1, '#cf1d27'); g.fillStyle = w; } g.fill(); g.clip(); for (let i = 4790; i < 5000; i += 3.2) line('rgba(70,0,6,.45)', .8, [i, 790], [i + 22, 900]); for (let z = 800; z < 892; z += 3.2) line('rgba(255,120,104,.28)', .8, [4830, z], [4995, z]); g.restore();
  // indicator window: brown glass with a fine square mesh, amber light caught low down at its outer end
  g.save(); path(TAIL.amber); { const w = g.createLinearGradient(4996, 0, 5104, 0); for (const [t, c] of [[0, '#4a1a14'], [.12, '#5a3a22'], [.36, '#4d3a35'], [1, '#54413f']]) w.addColorStop(t, c); g.fillStyle = w; } g.fill(); g.clip();
  for (let i = 0; i < 150; i++) { const r = Math.pow(rnd(i, 91.7), 1.5), u = 5001 + r * 40, z = 812 + rnd(i, 47.3) * 66 - r * 6; g.globalAlpha = (.35 + rnd(i, 3.9) * .6) * (1 - r * .8) * (z < 856 ? 1 : .55); dot(u, z, 1.6 + rnd(i, 13.1) * 3.4, 1.3 + rnd(i, 7.7) * 1.6, (u - 5016) * .05 + 1.3, ['#f2a52e', '#ff7f2a', '#9a8a35', '#ffd06a', '#c25a1c'][i % 5]); } g.globalAlpha = 1;
  for (let z = 806; z < 892; z += 3) line('rgba(22,12,11,.34)', .9, [4990, z], [5106, z]); for (let u = 5030; u < 5106; u += 3) line('rgba(22,12,11,.22)', .8, [u, 800], [u, 896]); dot(5054, 850, 9, 4, 0, 'rgba(255,138,70,.85)'); dot(5054, 850, 20, 8, 0, 'rgba(255,120,50,.2)');
  g.restore(); path(TAIL.amber); g.strokeStyle = 'rgba(226,150,132,.75)'; g.lineWidth = 1.1; g.stroke();
  // rounds: bowl shading, facets, bright rim
  const bowl = ([u, z, a, b], stops, facets, n, rim, w) => {
    const oval = k => { g.beginPath(); g.ellipse(u, z, a * k, b * k, 0, 0, 7); }; g.save(); oval(1); g.clip(); g.translate(u, z); g.scale(a / b, 1); const c = g.createRadialGradient(-b * .25, -b * .2, b * .05, 0, 0, b); for (const [t, q] of stops) c.addColorStop(t, q); g.fillStyle = c; g.fillRect(-b, -b, 2 * b, 2 * b);
    for (let i = 0; i < n; i++) { const [ok, q] = facets(i), r = Math.sqrt(rnd(i, 91.7)) * b * .9, th = rnd(i, 24.6) * 6.283; if (ok(Math.cos(th) * r / b, Math.sin(th) * r / b)) dot(Math.cos(th) * r, Math.sin(th) * r, b * (.12 + rnd(i, 5.3) * .16), b * .065, th + 1.57, q); }
    g.restore(); oval(.985); g.strokeStyle = rim; g.lineWidth = w; g.stroke();
  };
  const all = () => true, low = (x, y) => y < .1 && x < .35, reds = ['rgba(255,64,48,.75)', 'rgba(255,120,96,.7)', 'rgba(120,0,10,.55)', 'rgba(226,24,30,.7)'];
  g.strokeStyle = 'rgba(28,0,4,.75)'; g.lineWidth = 7; g.beginPath(); g.ellipse(5164, 855, 59, 49, 0, 0, 7); g.stroke();
  bowl(TAIL.stop, [[0, '#8c0d18'], [.55, '#5c0810'], [1, '#2f0307']], i => [low, reds[i & 3]], 80, '#ff6a58', 1.9); g.strokeStyle = 'rgba(255,90,74,.5)'; g.lineWidth = 1; g.beginPath(); g.ellipse(5164, 855, 46, 37, 0, 0, 7); g.stroke(); dot(5148, 857, 13, 5, 0, '#b9a3a6'); dot(5148, 857, 4, 14, 0, '#8d6f74');
  bowl(TAIL.pos, [[0, '#f0353a'], [.5, '#c4141f'], [1, '#7c0a14']], i => [all, reds[(i * 7) & 3]], 110, '#ff5648', 1.8);
  path([[5370, 886], [5398, 901], [5404, 884], [5392, 862], [5378, 868]]); g.fillStyle = '#f2342f'; g.fill(); path([[5486, 896], [5576, 905], [5524, 846], [5494, 862]]); g.fillStyle = 'rgba(230,30,38,.75)'; g.fill();
  g.strokeStyle = 'rgba(40,0,5,.6)'; g.lineWidth = 5; g.beginPath(); g.arc(5441, 848, 50.5, 0, 7); g.stroke();
  bowl(TAIL.rev, [[0, '#c9d0cd'], [.4, '#7f8886'], [.8, '#4a5250'], [1, '#2d3332']], i => [all, i % 3 ? 'rgba(240,246,244,.5)' : 'rgba(30,36,36,.5)'], 54, '#e4eaea', 3);
  // upright between the two halves, next to the shut line
  const d = g.createLinearGradient(5214, 0, 5250, 0); d.addColorStop(0, 'rgba(24,0,4,0)'); d.addColorStop(.35, 'rgba(24,0,4,.85)'); d.addColorStop(.8, 'rgba(24,0,4,.85)'); d.addColorStop(1, 'rgba(24,0,4,0)'); g.fillStyle = d; g.fillRect(5214, z0, 36, z1 - z0);
});
// front position lamp: long bright trough with a rail along its top and bottom
const trough = () => skinTex(820, 1080, 640, 720, 2.4, (g, [u0, u1, z0, z1]) => {
  const l = g.createLinearGradient(0, 712, 0, 650); for (const [t, c] of [[0, '#43464a'], [.12, '#8d9196'], [.3, '#e9e4dc'], [.5, '#f6efe4'], [.75, '#cfc9c1'], [1, '#5a5d61']]) l.addColorStop(t, c); g.fillStyle = l; g.fillRect(u0, z0, u1 - u0, z1 - z0);
  const line = (c, w, a, b) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
  line('#3a3d41', 3, [836, 694], [1066, 701]); line('#ffffff', 1.6, [836, 691], [1066, 698]); line('#3a3d41', 3, [836, 664], [1050, 682]); line('#ffffff', 1.6, [836, 667], [1050, 685]);
  for (let u = 872; u < 1056; u += 23) line('rgba(70,74,78,.35)', 1.2, [u, 668], [u + 5, 696]); const s = g.createRadialGradient(948, 684, 1, 948, 684, 34); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(.3, 'rgba(255,250,240,.6)'); s.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = s; g.fillRect(910, 650, 76, 70);
});

// paint colours. Black is shaped by its reflections, white by its shading, so they need different bases
export const PAINT = {
  black: { color: '#07080a', roughness: .34, metalness: 0, coat: .025, sheen: 0, env: 1.25, dark: '#050506', bay: '#0c0d0f' },
  white: { color: '#f1f0ec', roughness: .42, metalness: 0, coat: .04, sheen: .25, env: 1, dark: '#8f8e8a', bay: '#e4e3de' },
};

export function makeMaterials(atlas) {
  const white = '#f3f2ee', W = weave(), art = tailArt(), tip = trough();
  const lampRed = () => phy({ color: '#ffffff', map: art, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff2a20', emissiveMap: art, emissiveIntensity: 0 });
  const flash = () => phy({ color: '#dcdad4', roughness: .2, metalness: .25, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9a20', emissiveIntensity: 0, side: THREE.DoubleSide });
  const dome = () => phy({ color: '#4d230a', roughness: .2, metalness: .3, clearcoat: 1, clearcoatRoughness: .03, emissive: '#ff7f0a', emissiveIntensity: 0, side: THREE.DoubleSide });
  const paint = phy({ color: white, roughness: .42, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#dfe6f5') });
  const M = {
    paint, paintHood: phy({ color: white, roughness: .42, clearcoat: 1, clearcoatRoughness: .04, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#dfe6f5') }),
    carbon: phy({ color: '#ffffff', map: W, roughness: .45, metalness: .15, clearcoat: 1, clearcoatRoughness: .05 }),
    black: std({ color: '#121315', roughness: .72 }),
    gloss: phy({ color: '#0a0b0c', roughness: .25, clearcoat: 1, clearcoatRoughness: .05 }),
    sash: std({ color: '#101113', roughness: .5 }),
    ceramic: phy({ color: '#08090a', roughness: .12, clearcoat: 1 }),
    gap: std({ color: '#0b0c0d', roughness: 1 }),
    liner: std({ color: '#0d0e0f', roughness: 1, side: THREE.DoubleSide }),
    lampBlack: std({ color: '#0f1012', roughness: .42, metalness: .25, side: THREE.DoubleSide }),
    chrome: std({ color: '#e8eaec', roughness: .08, metalness: 1, side: THREE.DoubleSide }),
    darkChrome: std({ color: '#5a5e63', roughness: .16, metalness: 1, side: THREE.DoubleSide }),
    handle: std({ color: '#a9abad', roughness: .27, metalness: 1, side: THREE.DoubleSide }),
    titanium: std({ color: '#85868a', roughness: .3, metalness: .85 }),
    honeycomb: std({ color: '#1b1c1f', roughness: .5, metalness: .2, alphaMap: comb(), alphaTest: .5, side: THREE.DoubleSide }),
    lens: phy({ color: '#dfe7ee', roughness: .03, transparent: true, opacity: .09, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false }),
    tailRed: lampRed(), tailStop: lampRed(),
    tailClear: phy({ color: '#ffffff', map: art, roughness: .2, metalness: .1, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0 }),
    tailAmberL: phy({ color: '#ffffff', map: art, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9a20', emissiveMap: art, emissiveIntensity: 0 }),
    tailAmberR: phy({ color: '#ffffff', map: art, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9a20', emissiveMap: art, emissiveIntensity: 0 }),
    indicatorL: flash(), indicatorR: flash(), turnL: dome(), turnR: dome(),
    posPanel: phy({ color: '#ffffff', map: tip, roughness: .25, metalness: .25, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9f55', emissiveMap: tip, emissiveIntensity: 0, side: THREE.DoubleSide }),
    paintDark: std({ color: '#8f8e8a', roughness: .5 }),
    visor: phy({ color: '#0d0f11', roughness: .08, transparent: true, opacity: .76, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    pipeBlack: std({ color: '#202226', roughness: .28, metalness: .75, side: THREE.DoubleSide }),
    grilleBar: std({ color: '#1c1d20', roughness: .32, metalness: .5, side: THREE.DoubleSide }),
    glassF: phy({ color: '#cfe0d8', roughness: .02, transparent: true, opacity: .20, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    glassS: phy({ color: '#a9c0b6', roughness: .02, transparent: true, opacity: .34, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    glassB: phy({ color: '#8fa89d', roughness: .02, transparent: true, opacity: .42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    glassR: phy({ color: '#8fa89d', roughness: .02, transparent: true, opacity: .42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    rubber: std({ color: '#17181a', roughness: .86 }),
    steel: std({ color: '#9a9da1', roughness: .35, metalness: .9 }),
    alu: std({ color: '#c6c9cd', roughness: .32, metalness: .85 }),
    pipe: std({ color: '#b9b4ad', roughness: .22, metalness: 1, side: THREE.DoubleSide }),
    red: std({ color: '#c0101c', roughness: .45 }),
    pipeSatin: std({ color: '#b1aaa0', roughness: .33, metalness: 1, side: THREE.DoubleSide }), reflex: phy({ color: '#9b0a12', roughness: .2, clearcoat: 1 }), soot: std({ color: '#33322f', roughness: .8, metalness: .3, side: THREE.DoubleSide }), badge: std({ color: '#d9dcdf', roughness: .2, metalness: .72, side: THREE.DoubleSide }),
    burnt: std({ color: '#ffffff', vertexColors: true, roughness: .26, metalness: 1, side: THREE.DoubleSide }),
    hoodUnder: std({ color: '#dddcd7', roughness: .7 }),
    mirror: std({ color: '#cfd6da', roughness: .03, metalness: 1 }),
    projector: phy({ color: '#2a3036', roughness: .04, metalness: .55, clearcoat: 1, emissive: '#fff3dc', emissiveIntensity: 0 }),
    reflector: std({ color: '#d5d8dc', roughness: .12, metalness: 1, side: THREE.DoubleSide }),
    highBulb: std({ color: '#c3c2ba', roughness: .12, emissive: '#ffe3b4', emissiveIntensity: 0 }),
    posBulb: std({ color: '#c9ccd0', roughness: .2, emissive: '#ffdcae', emissiveIntensity: 0 }),
    fogLens: phy({ color: '#e6ebef', roughness: .05, transparent: true, opacity: .35, clearcoat: 1, emissive: '#fff4e0', emissiveIntensity: 0, depthWrite: false }),
    stopHigh: std({ color: '#5a0a0d', roughness: .2, emissive: '#ff1408', emissiveIntensity: 0 }),
    badgeBack: phy({ color: '#c8101e', roughness: .25, clearcoat: 1 }),
    decal: std({ map: atlas.tex, transparent: true, alphaTest: .25, roughness: .3, metalness: .4, polygonOffset: true, polygonOffsetFactor: -2 }),
    plate: std({ map: atlas.tex, roughness: .5 }), plateLit: std({ map: atlas.tex, roughness: .5, emissive: '#fff2d8', emissiveMap: atlas.tex, emissiveIntensity: 0 }),
    // cabin
    dash: std({ color: '#303134', roughness: .86, side: THREE.DoubleSide }), dashTrim: std({ color: '#6a6d72', roughness: .34, metalness: .8 }), silver: std({ color: '#a2a6aa', roughness: .4, metalness: .78 }), door: std({ color: '#2b2c2f', roughness: .88, side: THREE.DoubleSide }),
    leather: std({ color: '#1b1c1e', roughness: .6 }), suede: std({ color: '#1c1d1f', roughness: .98 }), cloth: std({ color: '#232427', roughness: .95, side: THREE.DoubleSide }), seatSide: std({ color: '#1b1c1f', roughness: .8 }),
    carpet: std({ color: '#141517', roughness: 1, side: THREE.DoubleSide }), headliner: std({ color: '#8d8b86', roughness: 1, side: THREE.DoubleSide }), floorMetal: std({ color: '#d9d8d3', roughness: .55 }), cage: std({ color: '#e9e8e3', roughness: .35 }),
    keyLight: new THREE.MeshBasicMaterial({ color: '#8fe83a', toneMapped: false }),
    atlasCard: std({ map: atlas.tex, roughness: .4, emissive: '#ffffff', emissiveMap: atlas.tex, emissiveIntensity: .35 }),
    knobAlu: std({ color: '#cfd2d6', roughness: .26, metalness: .95 }), knobWhite: phy({ color: '#f2f2ee', roughness: .25, clearcoat: 1 }), knobTi: std({ color: '#5b6fb5', roughness: .2, metalness: 1 }),
    // engine bay and underside
    bayWhite: phy({ color: white, roughness: .5, clearcoat: .6, side: THREE.DoubleSide }), camRed: std({ color: '#8c0d17', roughness: .6 }), castAlu: std({ color: '#a4a6a8', roughness: .55, metalness: .6 }), castSilver: std({ color: '#c3c5c6', roughness: .42, metalness: .7, side: THREE.DoubleSide }), castIron: std({ color: '#6a4c3c', roughness: .7, metalness: .5 }),
    yellow: std({ color: '#e6b800', roughness: .5 }), blue: std({ color: '#143c8c', roughness: .4 }), gold: std({ color: '#a88442', roughness: .35, metalness: .8 }), capBlue: std({ color: '#2b62c4', roughness: .5 }), batteryTop: std({ color: '#7d8084', roughness: .6 }), fluid: std({ color: '#e7e4d6', roughness: .4 }),
    carbonPlain: phy({ color: '#1b1c1f', roughness: .4, clearcoat: 1 }), burnt2: std({ color: '#8d86a8', roughness: .25, metalness: 1 }),
    // wheels
    wheel: std({ color: '#b9bcc0', roughness: .30, metalness: .55, side: THREE.DoubleSide }),
    barrel: std({ color: '#4d5054', roughness: .5, metalness: .6, side: THREE.DoubleSide }),
    tyre: std({ color: '#1a1b1d', roughness: .88 }),
    tyreLine: std({ color: '#2a2b2e', roughness: .7 }),
    capBlack: std({ color: '#141517', roughness: .45, metalness: .3 }),
    disc: std({ color: '#a2a4a7', roughness: .34, metalness: .85 }),
    discHat: std({ color: '#6d6f72', roughness: .6, metalness: .5 }),
    castBlack: std({ color: '#26272a', roughness: .8, metalness: .2 }),
    caliper: phy({ color: '#7d8186', roughness: .4, metalness: .2, clearcoat: .5 }),
    caliperRaw: std({ color: '#7d8186', roughness: .5, metalness: .4 }),
  };
  for (const m of Object.values(M)) if (m.isMeshStandardMaterial) m.onBeforeCompile = shaded;
  return M;
}
export { canvasTex };
