// Sky, sun and far horizon, painted once on the graphics chip and then used twice:
// as the backdrop, and as what the paintwork reflects.
import * as THREE from '../../vendor/three/three.module.min.js';

const c3 = h => new THREE.Color(h);
export const SKIES = {
  // late-morning haze over the hills
  day: {
    sun: [-.46, .62, -.36], sunColour: '#fff1d8', sunPower: 2.7, disc: 16, glow: .55,
    zenith: '#3f78b8', mid: '#86b4dc', horizon: '#d9e6ee', ground: '#5d6a55', cloud: .52, cloudLight: '#ffffff', cloudShade: '#a9b8c8',
    hills: ['#8fa9b4', '#7c9a98', '#688a78'], hillTop: [.050, .066, .060], sea: '#8fb0bf', lights: 0,
    fog: '#c9d9e0', fogNear: 40, fogFar: 820, hemi: ['#cfe2f5', '#83826f', 1.6], env: .92, cabin: .4, exposure: 1.0,
  },
  // the practice street: high thin cloud, soft light
  street: {
    sun: [.52, .70, .36], sunColour: '#fff3df', sunPower: 2.3, disc: 12, glow: .5,
    zenith: '#5f92c4', mid: '#a5c6e0', horizon: '#e6edf0', ground: '#6a6a66', cloud: .42, cloudLight: '#ffffff', cloudShade: '#b9c4ce',
    hills: ['#9cb3bb', '#8aa5a3', '#7a9688'], hillTop: [.070, .085, .060], sea: '#9ab7c2', lights: 0,
    fog: '#d5dfe3', fogNear: 40, fogFar: 330, hemi: ['#dbe8f5', '#8a857a', 1.75], env: .95, cabin: .4, exposure: 1.0,
  },
  // sun just gone, city lights on
  dusk: {
    sun: [.62, .16, -.78], sunColour: '#ffb68a', sunPower: .7, disc: 0, glow: 1.0,
    zenith: '#27345a', mid: '#66719c', horizon: '#eeb492', ground: '#23262d', cloud: .46, cloudLight: '#eba58c', cloudShade: '#5b608a',
    hills: ['#5f6384', '#41465f', '#2b3044'], hillTop: [.060, .072, .050], sea: '#55638a', lights: 1,
    fog: '#4c4c68', fogNear: 60, fogFar: 1500, hemi: ['#a9b0cc', '#54504f', 2.1], env: 1.25, cabin: .22, exposure: 1.18,
  },
  // a clear winter night: moon, a few stars, the city's glow along the horizon
  night: {
    sun: [.44, .52, -.62], sunColour: '#a9bce6', sunPower: .5, disc: 1.4, size: [.99988, .99994], glow: .16, stars: 1,
    zenith: '#060a16', mid: '#0f1830', horizon: '#38344a', ground: '#07090c', cloud: .56, cloudLight: '#39405c', cloudShade: '#141a2c',
    hills: ['#151b2c', '#0e1420', '#090d15'], hillTop: [.054, .066, .050], sea: '#0d1526', lights: 1,
    fog: '#0d1322', fogNear: 30, fogFar: 900, hemi: ['#5a6480', '#1c1b1a', 1.0], env: 1.7, cabin: .8, exposure: 1.2,
  },
};
// over the real New Territories the hills are real too, so none are painted on the sky
SKIES.dayFar = { ...SKIES.day, hillTop: [0, 0, 0], sea: '#cfdde4', ground: '#c3d2da', horizon: '#d5e2ea', fog: '#cddbe3', fogNear: 120, fogFar: 11500, cloud: .50, hemi: ['#cfe2f5', '#8a8a78', 1.7] };
SKIES.nightFar = { ...SKIES.night, hillTop: [0, 0, 0], city: 0, sea: '#1b2134', ground: '#141a2a', horizon: '#2c2c40', fog: '#121829', fogNear: 60, fogFar: 9000 };
SKIES.nightStreet = { ...SKIES.night, sun: [.40, .62, .30], horizon: '#463d48', fogNear: 40, fogFar: 330, env: 1.8 };

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = `
precision highp float; varying vec2 vUv;
uniform vec3 uSun, uSunCol, uZen, uMid, uHor, uGnd, uCloudL, uCloudS, uH0, uH1, uH2, uSea; uniform vec4 uP; uniform vec3 uTop; uniform float uLights, uStars; uniform vec2 uSize;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
// ridge height round the horizon; wraps because it is sampled on a circle
float ridge(vec2 d, float f, float o){ vec2 q = d * f + o; return fbm(q) * .75 + .25 * vn(q * 3.1); }
void main(){
  float az = (vUv.x - .5) * 6.2831853, el = (vUv.y - .5) * 3.14159265;
  vec3 d = vec3(cos(el) * sin(az), sin(el), -cos(el) * cos(az)); vec2 a = normalize(d.xz);
  float h = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(uHor, uMid, smoothstep(0., .22, h)); c = mix(c, uZen, smoothstep(.12, .85, h));
  c += uSunCol * (pow(s, 6.) * .16 + pow(s, 40.) * .28) * uP.y;
  if (d.y > .015) {
    vec2 p = d.xz / (d.y + .16) * 1.15; float n = fbm(p + 7.3), m = fbm(p * 1.02 + 7.3 + uSun.xz * .16);
    float k = smoothstep(uP.z, uP.z + .26, n) * smoothstep(.02, .14, d.y), lit = clamp((n - m) * 3.2 + .58, 0., 1.);
    c = mix(c, mix(uCloudS, uCloudL, lit) + uSunCol * pow(s, 10.) * .25, k * .86);
  }
  if (uStars > 0. && d.y > .04) { vec2 g = vec2(az * cos(el) * 300., el * 300.), i = floor(g), f = fract(g) - .5; float q = h1(i + 31.), m = h1(i + 77.); c += mix(vec3(1., .88, .74), vec3(.78, .88, 1.), h1(i + 5.)) * step(.9935, q) * smoothstep(.42, .1, length(f)) * (.10 + .75 * m * m * m) * smoothstep(.05, .45, d.y) * uStars; }
  c += uSunCol * smoothstep(uSize.x, uSize.y, s) * uP.x;
  // three layers of hills, paler with distance, standing in the sea
  float r0 = uTop.x * (.25 + 1.25 * ridge(a, 2.1, 3.)), r1 = uTop.y * (-.15 + 1.35 * ridge(a, 3.2, 11.)), r2 = uTop.z * (-.45 + 1.5 * ridge(a, 4.6, 23.));
  float w = .0016;
  if (d.y < .2) {
    vec3 haze = mix(uHor, uFogMix(c), 0.);
    c = mix(c, mix(uH0, haze, .35 + .3 * smoothstep(r0, 0., d.y)), smoothstep(r0 + w, r0 - w, d.y));
    c = mix(c, mix(uH1, haze, .12 + .35 * smoothstep(r1, 0., d.y)), smoothstep(r1 + w, r1 - w, d.y));
    c = mix(c, mix(uH2, haze, .02 + .30 * smoothstep(r2, 0., d.y)), smoothstep(r2 + w, r2 - w, d.y));
    if (uLights > 0. && d.y > 0. && d.y < max(r1, .022)) { vec2 g = vec2(az * 640., d.y * 1500.), i = floor(g); float q = h1(i), city = smoothstep(.35, .7, vn(vec2(az * 9., 4.))); vec2 f = fract(g) - .5;
      c += mix(vec3(1., .62, .28), vec3(.8, .9, 1.), step(.6, h1(i + 9.))) * step(.80 - .16 * city, q) * smoothstep(.34, .1, length(f)) * (.35 + .9 * city) * smoothstep(.03, .004, d.y); }
  }
  if (d.y < 0.) { float t = smoothstep(0., -.05, d.y); c = mix(mix(uSea, uHor, .35 * smoothstep(-.02, 0., d.y)), uGnd, t); }
  gl_FragColor = vec4(c, 1.);
}`.replace('uFogMix(c)', 'c');

function bake(renderer, p, w, h, half) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: half ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  const u = v => ({ value: v }), sun = new THREE.Vector3(...p.sun).normalize();
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false, uniforms: {
    uSun: u(sun), uSunCol: u(c3(p.sunColour)), uZen: u(c3(p.zenith)), uMid: u(c3(p.mid)), uHor: u(c3(p.horizon)), uGnd: u(c3(p.ground)), uCloudL: u(c3(p.cloudLight)), uCloudS: u(c3(p.cloudShade)),
    uH0: u(c3(p.hills[0])), uH1: u(c3(p.hills[1])), uH2: u(c3(p.hills[2])), uSea: u(c3(p.sea)), uTop: u(new THREE.Vector3(...p.hillTop)), uLights: u(p.city ?? p.lights), uStars: u(half ? 0 : p.stars || 0), uSize: u(new THREE.Vector2(...(p.size || [.99955, .9998]))), uP: u(new THREE.Vector4(half ? p.disc : Math.min(1, p.disc), p.glow, p.cloud, 0)) } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.Camera(), was = renderer.getRenderTarget(), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.toneMapping = tm;
  mat.dispose(); quad.geometry.dispose(); return rt;
}


export function makeSky(renderer, id) {
  const p = SKIES[id], big = bake(renderer, p, 2048, 1024, false), small = bake(renderer, p, 512, 256, true);
  small.texture.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(small.texture); pm.dispose(); small.dispose();
  // the sphere's own map runs the other way round, so build uv from the direction
  const g = new THREE.SphereGeometry(1, 48, 32), P = g.attributes.position, U = g.attributes.uv;
  const ix = g.index.array, pos = [], uv = [];
  for (let i = 0; i < ix.length; i += 3) { const t = [0, 1, 2].map(k => { const j = ix[i + k], x = P.getX(j), y = P.getY(j), z = P.getZ(j); return [x, y, z, Math.atan2(x, -z) / (2 * Math.PI) + .5, Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + .5]; });
    const m = Math.max(t[0][3], t[1][3], t[2][3]); for (const v of t) { if (Math.abs(v[0]) + Math.abs(v[2]) < 1e-5) v[3] = m - .01; else if (m - v[3] > .5) v[3] += 1; pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.dispose();
  const dome = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: big.texture, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false })); dome.renderOrder = -10; dome.frustumCulled = false; dome.scale.setScalar(900); dome.name = 'sky';
  return { p, dome, env: env.texture, sun: new THREE.Vector3(...p.sun).normalize(), dispose() { big.dispose(); env.dispose(); sg.dispose(); dome.material.dispose(); } };
}
