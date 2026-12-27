// After dark: what the headlamps throw on the road, the pools under the street lamps,
// the studs that only answer to a headlamp, and the harbour seen from the hill.
import * as THREE from '../../vendor/three/three.module.min.js';
import { canvas, texture, rng } from './paint.js';
import { smooth, basic, ribbon, merge } from './build.js';

const RAD = Math.PI / 180, SODIUM = '#ffc58a';
// Rough ground sends a good part of a grazing beam straight back to the driver, which plain shading leaves out.
// Compiled only where there are headlamps.
{ const C = THREE.ShaderChunk, k = 'lights_lambert_pars_fragment'; C[k] = C[k].replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotNL = dot( geometryNormal, directLight.direction );\n#if NUM_SPOT_LIGHTS > 0\ndotNL = dotNL * .86 + .14;\n#endif\ndotNL = saturate( dotNL );'); }

// ---- headlamps. Brightness by angle from straight ahead, degrees: x to the right, y up.
// Traffic keeps left here, so the dipped beam is cut off level on the right and lifts to the left.
const bell = (x, w) => Math.exp(-((x / w) ** 2)), SPAN = 32;
const dipped = (x, y) => { const edge = -.55 + Math.min(1.9, Math.max(0, -x - .4) * .27), lid = 1 - smooth(edge - .55, edge + .3, y); return lid * (.90 * bell(x + 1.6, 7) * bell(y + 1.0, 1.5) + .29 * bell(x, 17) * bell(y + 1.7, 2.3) + .068 * bell(x, 25) * bell(y + 5, 6.5)) + .008 * bell(x, 20) * bell(y, 9); };
const main = (x, y) => .92 * bell(x, 5) * bell(y - .1, 2.4) + .20 * bell(x, 15) * bell(y, 5);
const cache = {}, pattern = (name, f) => cache[name] ||= (() => { const n = 384, k = Math.tan(SPAN * RAD), t = new THREE.CanvasTexture(canvas(n, n, g => { const im = g.createImageData(n, n), d = im.data; for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q += 4) { const u = ((i + .5) / n * 2 - 1) * k, v = (1 - (j + .5) / n * 2) * k, x = Math.atan(u), y = Math.atan(v * Math.cos(x)); d[q] = d[q + 1] = d[q + 2] = Math.min(1, f(x / RAD, y / RAD)) ** (1 / 2.2) * 255; d[q + 3] = 255; } g.putImageData(im, 0, 0); })); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })();
export function beams(body) {
  return [['dipped', dipped, 580, 130], ['main', main, 1300, 300]].map(([name, f, power, reach]) => { const l = new THREE.SpotLight('#fff0d8', 0, reach, SPAN * RAD, .3, 1.25); l.map = pattern(name, f); l.userData.power = power; l.position.set(0, .66, -1.2); l.target.position.set(0, .66, -20); body.add(l, l.target); return l; });
}

// ---- street lamps
const pool = () => cache.pool ||= texture(canvas(128, 128, (g, n) => { const im = g.createImageData(n, n), d = im.data; for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q += 4) { const r = Math.hypot(i + .5 - n / 2, j + .5 - n / 2) / (n / 2), v = Math.max(0, 1 - r * r) ** 2.4; d[q] = d[q + 1] = d[q + 2] = v * 255; d[q + 3] = 255; } g.putImageData(im, 0, 0); }), { repeat: false });
export const poolMat = (colour = SODIUM, opacity = .34) => basic({ map: pool(), color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
// light lying on the road, following its bends and banking. at: [s, d] of every lamp head
export function pools(road, at, half, { along = 15, across = 9 } = {}) {
  const n = Math.round(along / road.ds), cols = [-1, -.5, 0, .5, 1].map(k => k * half);
  const m = new THREE.Mesh(merge(at.map(([s, d]) => { const i0 = Math.round(s / road.ds), g = ribbon(road, () => cols.map(c => [c, .014, .5 + (c - d) / across / 2]), { from: i0 - n, to: i0 + n }), U = g.attributes.uv; for (let j = 0; j <= 2 * n; j++) for (let c = 0; c < cols.length; c++) U.setY(j * cols.length + c, j / n / 2); return g; })), poolMat()); m.renderOrder = 2; return m;
}
export const halo = () => cache.halo ||= texture(canvas(64, 64, g => { const l = g.createRadialGradient(32, 32, 1, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.18, 'rgba(255,255,255,.75)'); l.addColorStop(.45, 'rgba(255,255,255,.16)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); }), { repeat: false });
// soft balls of light: list of [x, y, z, colour?]
export function glows(list, size, opacity = .8, colour = SODIUM) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(p => { c.set(p[3] || colour); return [c.r, c.g, c.b]; }), 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: halo(), vertexColors: true, size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity })); m.frustumCulled = false; m.renderOrder = 5; return m;
}

// ---- road studs: list of [x, y, z, colour]. Dark until a beam finds them
export function studs(list) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color(), size = new THREE.Vector2(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(list.flatMap(p => { c.set(p[3]); return [c.r, c.g, c.b]; }), 3));
  const U = { uLamp: { value: new THREE.Vector3() }, uAhead: { value: new THREE.Vector3(0, 0, -1) }, uBeam: { value: new THREE.Vector2() }, uPx: { value: 500 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    vertexShader: `attribute vec3 tone; uniform vec3 uLamp, uAhead; uniform vec2 uBeam; uniform float uPx; varying vec3 vC;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vec3 l = w.xyz - uLamp; float d = max(length(l), 1.), a = dot(l, uAhead) / d;
  float b = uBeam.x * smoothstep(.82, .985, a) * smoothstep(105., 14., d) + uBeam.y * smoothstep(.95, .998, a) * smoothstep(260., 50., d);
  vec4 p = viewMatrix * w; gl_Position = projectionMatrix * p; gl_Position.z -= .0008 * gl_Position.w; gl_PointSize = clamp(uPx * .15 / max(.1, -p.z), 1.7, 13.); vC = tone * min(b * 1.5, 1.1); if (b < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., .1, r), 1.);
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 4;
  m.onBeforeRender = (r, s, cam) => { U.uPx.value = r.getDrawingBufferSize(size).y * .5 * cam.projectionMatrix.elements[5]; };
  m.aim = (x, y, z, yaw, out) => { U.uAhead.value.set(-Math.sin(yaw), 0, -Math.cos(yaw)); U.uLamp.value.set(x, y + .7, z).addScaledVector(U.uAhead.value, 1.2); U.uBeam.value.set(out.low ? 1 : 0, out.high ? 1 : 0); }; return m;
}

// ---- the harbour: towers along the water, painted once, with their light lying on the sea in front
const skyline = () => canvas(2048, 256, (g, W, H) => {
  const r = rng(23), lit = ['#ffd9a0', '#ffc27a', '#ffe9c8', '#dfeaff', '#fff4dc']; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  for (const [n, lo, hi, dim] of [[150, 40, 120, .45], [120, 30, 150, .75], [90, 16, 80, 1]]) for (let i = 0; i < n; i++) {
    const w = 8 + r() * 15 | 0, middle = Math.exp(-(((i / n - .55) / .26) ** 2)), h = (lo + (hi - lo) * r() ** 1.6 * (.45 + .55 * middle)) * (1 + (r() < .05 ? .5 : 0)) | 0, x = (i + r()) / n * W | 0, y = H - h, tone = lit[r() * 5 | 0], full = r() < .16; g.globalAlpha = 1; g.fillStyle = `rgb(${5 * dim | 0},${7 * dim | 0},${13 * dim | 0})`; g.fillRect(x, y, w, h); g.fillStyle = tone;
    for (let a = 1; a < w - 1; a += 2) for (let b = 2; b < h; b += 3) if (r() < (full ? .8 : .34)) { g.globalAlpha = dim * (.35 + r() * .65); g.fillRect(x + a, y + b, 1, 1.6); }
    if (r() < .24) { g.globalAlpha = dim; g.fillStyle = ['#ff3b4e', '#3fd0ff', '#ff5fd0', '#ffd23e', '#5dff9a', '#ffffff'][r() * 6 | 0]; if (r() < .5) g.fillRect(x, y, w, 2 + r() * 4); else g.fillRect(x + (r() < .5 ? 0 : w - 2), y, 2, h * .8); } if (h > 110) { g.globalAlpha = 1; g.fillStyle = '#ff5a4a'; g.fillRect(x + w / 2, y - 3, 1.5, 2); } }
  g.globalAlpha = 1; for (let x = 0; x < W; x += 5) { g.fillStyle = r() < .5 ? '#ffb469' : '#ffd9a0'; g.fillRect(x, H - 3, 2, 2); }
});
export function harbour(x, z, { from = 100, sweep = 210, r = 1500, tall = 210, sea = -1 } = {}) {
  const grp = new THREE.Group(), art = skyline(), T = (c, n) => { const t = texture(c, { aniso: 4 }); t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(n, 1); return t; }, mat = (t, o) => basic({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, opacity: o }), n = 2.2, seg = 72, arc = (r0, y0, r1, y1) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= seg; i++) { const a = (from + sweep * i / seg) * RAD, s = Math.sin(a), c = -Math.cos(a); pos.push(s * r0, y0, c * r0, s * r1, y1, c * r1); uv.push(i / seg, 0, i / seg, 1); if (i < seg) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
  // on the water every light becomes a long streak
  const wet = canvas(2048, 64, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.filter = 'none'; for (let i = 0; i < 26; i++) { g.globalAlpha = .13; g.globalCompositeOperation = 'lighter'; g.drawImage(art, 0, 90, W, 166, (i % 3) - 1, H - 6 - i * 1.2, W, 6 + i * 1.2); } g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1; const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#000'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.35)'; const q = rng(5); for (let i = 0; i < 260; i++) g.fillRect(q() * W, q() * H, 30 + q() * 90, 1); });
  grp.add(new THREE.Mesh(arc(r, sea, r, sea + tall), mat(T(art, n), 1)), new THREE.Mesh(arc(r - 620, sea + .4, r, sea + .4), mat(T(wet, n), .75))); grp.position.set(x, 0, z); for (const m of grp.children) { m.frustumCulled = false; m.renderOrder = -5; } return grp;
}
