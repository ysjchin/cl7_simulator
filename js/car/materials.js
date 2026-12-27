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
// rear lamp: reflector tip, ribbed amber panel, three rounds with faceted bowls
const tailArt = () => skinTex(4800, 5560, 765, 925, 2.2, (g, [u0, u1, z0, z1]) => {
  const l = g.createLinearGradient(0, z1, 0, z0); l.addColorStop(0, '#4d0308'); l.addColorStop(.3, '#a30d17'); l.addColorStop(.62, '#7c0810'); l.addColorStop(1, '#420206'); g.fillStyle = l; g.fillRect(u0, z0, u1 - u0, z1 - z0);
  const path = p => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  // bright streaks along the top and bottom edges of the housing
  g.strokeStyle = '#ff4a3c'; g.globalAlpha = .75; g.lineWidth = 3; g.beginPath(); g.moveTo(5052, 896); g.lineTo(5120, 899); g.moveTo(5030, 800); g.lineTo(5200, 801); g.moveTo(5262, 893); g.lineTo(5282, 902); g.moveTo(5380, 880); g.lineTo(5396, 900); g.stroke(); g.globalAlpha = 1;
  g.save(); path(TAIL.tip); g.fillStyle = '#b5121c'; g.fill(); g.clip(); g.strokeStyle = 'rgba(255,120,110,.35)'; g.lineWidth = .7; for (let i = 4790; i < 5000; i += 4) { g.beginPath(); g.moveTo(i, 790); g.lineTo(i + 30, 900); g.stroke(); } for (let z = 800; z < 890; z += 4) { g.beginPath(); g.moveTo(4840, z); g.lineTo(4995, z); g.stroke(); } g.restore();
  g.strokeStyle = '#3a0307'; g.lineWidth = 3; path(TAIL.tip); g.stroke();
  g.save(); path(TAIL.amber); g.fillStyle = '#5a4030'; g.fill(); g.clip(); const a = g.createRadialGradient(5012, 830, 4, 5012, 830, 60); a.addColorStop(0, '#f0b52a'); a.addColorStop(.35, 'rgba(214,122,20,.8)'); a.addColorStop(1, 'rgba(90,64,48,0)'); g.fillStyle = a; g.fillRect(4980, 800, 140, 100);
  g.strokeStyle = 'rgba(20,10,8,.55)'; g.lineWidth = 1.4; for (let z = 806; z < 892; z += 4) { g.beginPath(); g.moveTo(4985, z); g.lineTo(5112, z); g.stroke(); } g.fillStyle = '#ff8a4a'; g.fillRect(5060, 846, 14, 7); g.restore(); g.strokeStyle = '#e0a48c'; g.lineWidth = 1.6; path(TAIL.amber); g.stroke();
  const bowl = ([u, z, r], red) => {
    const c = g.createRadialGradient(u - r * .2, z + r * .3, r * .1, u, z, r); if (red) { c.addColorStop(0, '#d11c26'); c.addColorStop(.55, '#8e0912'); c.addColorStop(1, '#4b0307'); } else { c.addColorStop(0, '#dfe2e4'); c.addColorStop(.5, '#8b9094'); c.addColorStop(1, '#4b4f53'); }
    g.fillStyle = c; g.beginPath(); g.arc(u, z, r, 0, 7); g.fill(); g.save(); g.clip();
    for (let i = 0; i < 46; i++) { const h = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1, k = Math.abs(Math.sin(i * 47.3) * 24634.6) % 1, q = Math.sqrt(h) * r * .92, th = k * 6.28; g.fillStyle = red ? (i % 3 ? 'rgba(255,86,64,.55)' : 'rgba(255,190,170,.6)') : (i % 3 ? 'rgba(255,255,255,.55)' : 'rgba(40,44,48,.45)'); g.save(); g.translate(u + Math.cos(th) * q, z + Math.sin(th) * q); g.rotate(th); g.fillRect(-r * .13, -r * .035, r * .26, r * .07); g.restore(); }
    g.restore(); g.strokeStyle = red ? '#ff5a4a' : '#eef0f1'; g.lineWidth = red ? 1.8 : 3.4; g.beginPath(); g.arc(u, z, r - 1, 0, 7); g.stroke();
    if (red) { g.strokeStyle = 'rgba(30,0,3,.7)'; g.lineWidth = 7; g.beginPath(); g.arc(u, z, r + 4, 3.6, 6.4); g.stroke(); }
  };
  bowl(TAIL.stop, true); bowl(TAIL.pos, true); bowl(TAIL.rev, false);
});
// front indicator: clear strip over bright facets
const flasher = () => skinTex(820, 1080, 640, 720, 2, (g, [u0, u1, z0, z1]) => {
  const l = g.createLinearGradient(0, z1, 0, z0); l.addColorStop(0, '#6e7277'); l.addColorStop(.35, '#f4f2ec'); l.addColorStop(.6, '#b9bcbf'); l.addColorStop(1, '#54585c'); g.fillStyle = l; g.fillRect(u0, z0, u1 - u0, z1 - z0);
  g.fillStyle = 'rgba(255,196,120,.55)'; g.fillRect(842, 655, 16, 60); g.strokeStyle = 'rgba(40,44,48,.4)'; g.lineWidth = 1.4; for (let u = 860; u < 1076; u += 13) { g.beginPath(); g.moveTo(u, 640); g.lineTo(u + 8, 720); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(940, 676, 34, 14);
});

// paint colours. Black is shaped by its reflections, white by its shading, so they need different bases
export const PAINT = {
  black: { color: '#07080a', roughness: .34, metalness: 0, coat: .025, sheen: 0, env: 1.25, dark: '#050506', bay: '#0c0d0f' },
  white: { color: '#f1f0ec', roughness: .42, metalness: 0, coat: .04, sheen: .25, env: 1, dark: '#8f8e8a', bay: '#e4e3de' },
};

export function makeMaterials(atlas) {
  const white = '#f3f2ee', W = weave(), art = tailArt(), flash = flasher();
  const lampRed = () => phy({ color: '#ffffff', map: art, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff2a20', emissiveMap: art, emissiveIntensity: 0 });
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
    handle: std({ color: '#a7abb0', roughness: .12, metalness: 1, side: THREE.DoubleSide }),
    titanium: std({ color: '#85868a', roughness: .3, metalness: .85 }),
    honeycomb: std({ color: '#1b1c1f', roughness: .5, metalness: .2, alphaMap: comb(), alphaTest: .5, side: THREE.DoubleSide }),
    lens: phy({ color: '#dfe7ee', roughness: .03, transparent: true, opacity: .09, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false }),
    tailRed: lampRed(), tailStop: lampRed(),
    tailClear: phy({ color: '#ffffff', map: art, roughness: .2, metalness: .1, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0 }),
    tailAmberL: phy({ color: '#ffffff', map: art, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9a20', emissiveMap: art, emissiveIntensity: 0 }),
    tailAmberR: phy({ color: '#ffffff', map: art, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9a20', emissiveMap: art, emissiveIntensity: 0 }),
    indicatorL: phy({ color: '#ffffff', map: flash, roughness: .25, metalness: .25, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9a20', emissiveIntensity: 0, side: THREE.DoubleSide }),
    indicatorR: phy({ color: '#ffffff', map: flash, roughness: .25, metalness: .25, clearcoat: 1, clearcoatRoughness: .02, emissive: '#ff9a20', emissiveIntensity: 0, side: THREE.DoubleSide }),
    paintDark: std({ color: '#8f8e8a', roughness: .5 }),
    visor: phy({ color: '#0d0f11', roughness: .08, transparent: true, opacity: .76, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    pipeBlack: std({ color: '#202226', roughness: .28, metalness: .75, side: THREE.DoubleSide }),
    grilleBar: std({ color: '#1c1d20', roughness: .32, metalness: .5, side: THREE.DoubleSide }),
    amber: phy({ color: '#d7710c', roughness: .2, transparent: true, opacity: .85, emissive: '#ff8a00', emissiveIntensity: 0 }),
    glassF: phy({ color: '#cfe0d8', roughness: .02, transparent: true, opacity: .20, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    glassS: phy({ color: '#a9c0b6', roughness: .02, transparent: true, opacity: .34, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    glassB: phy({ color: '#8fa89d', roughness: .02, transparent: true, opacity: .42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    glassR: phy({ color: '#8fa89d', roughness: .02, transparent: true, opacity: .42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    rubber: std({ color: '#17181a', roughness: .86 }),
    steel: std({ color: '#9a9da1', roughness: .35, metalness: .9 }),
    alu: std({ color: '#c6c9cd', roughness: .32, metalness: .85 }),
    pipe: std({ color: '#b9b4ad', roughness: .22, metalness: 1, side: THREE.DoubleSide }),
    red: std({ color: '#c0101c', roughness: .45 }),
    burnt: std({ color: '#ffffff', vertexColors: true, roughness: .2, metalness: 1, side: THREE.DoubleSide }),
    hoodUnder: std({ color: '#dddcd7', roughness: .7 }),
    mirror: std({ color: '#cfd6da', roughness: .03, metalness: 1 }),
    projector: phy({ color: '#dfe6ee', roughness: .03, metalness: .1, clearcoat: 1, emissive: '#fff3dc', emissiveIntensity: 0 }),
    reflector: std({ color: '#d5d8dc', roughness: .12, metalness: 1, side: THREE.DoubleSide }),
    highBulb: std({ color: '#f1f2f2', roughness: .1, emissive: '#fff4e0', emissiveIntensity: 0 }),
    posBulb: std({ color: '#c9ccd0', roughness: .2, emissive: '#fff4e0', emissiveIntensity: 0 }),
    turnBulb: std({ color: '#d98a2b', roughness: .2, emissive: '#ff8a00', emissiveIntensity: 0 }),
    fogLens: phy({ color: '#e6ebef', roughness: .05, transparent: true, opacity: .35, clearcoat: 1, emissive: '#fff4e0', emissiveIntensity: 0, depthWrite: false }),
    stopHigh: std({ color: '#5a0a0d', roughness: .2, emissive: '#ff1408', emissiveIntensity: 0 }),
    badgeBack: phy({ color: '#c8101e', roughness: .25, clearcoat: 1 }),
    decal: std({ map: atlas.tex, transparent: true, alphaTest: .25, roughness: .3, metalness: .4, polygonOffset: true, polygonOffsetFactor: -2 }),
    plate: std({ map: atlas.tex, roughness: .5 }),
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
