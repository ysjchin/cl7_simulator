// Renderer, cameras and the two places the car can be: in the workshop or out on the road.
import * as THREE from '../vendor/three/three.module.min.js';
import { Car, EYE } from './car/index.js';
import { D } from './car/kit.js';
import { buildSpec, clamp, G } from './sim/spec.js';
import { buildWorkshop, contact } from './world/workshop.js';
import { makeWorld } from './world/scene.js';
import { beams } from './world/night.js';
import { FAR } from './world/land.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
// garage viewpoints: look-at point, yaw (0 = from the front, + = towards the car's right), pitch, distance
export const LOOK = {
  home: [0, .60, 1.35, -.62, .15, 6.5], side: [0, .58, 1.36, -1.57, .06, 7.6], bay: [0, .74, -.15, -.12, .92, 2.9], rear: [0, .62, 2.9, 2.72, .13, 4.9], wheel: [-.75, .33, 0, -1.02, .05, 2.5], front: [0, .52, -.4, -.42, .08, 4.4], under: [0, .35, 1.2, -1.25, -.02, 5.2],
  cabin: null, plate: [0, .47, -.9, -.16, .05, 2.7], plateR: [0, .84, 3.5, 3.0, .08, 2.6], lamp: [-.45, .66, -.6, -.55, .10, 2.5], tail: [-.4, .80, 3.4, -2.75, .10, 2.8],
};
export const CAMS = ['cabin', 'dash', 'hood', 'chase', 'orbit'];

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); this.canvas = canvas;
    r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = true;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .05, 2400); this.scene.add(this.cam); this.mode = 'none';
    this.dprMax = Math.min(globalThis.devicePixelRatio || 1, 2); this.dpr = Math.min(this.dprMax, 1.75); this.quality = 'auto'; this.acc = this.cnt = this.calm = 0; this.eye = { x: 0, y: 0, z: 0, yaw: 0, p: 0 }; this.orbit = { yaw: -.62, pitch: .15, dist: 7.2, t: V(0, .6, 1.35) }; this.goal = null; this.view = 'chase'; this.size(1, 1);
  }
  size(w, h) { if (w === this.w && h === this.h && this.dpr === this.was) return; this.w = w; this.h = h; this.was = this.dpr; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  setBuild(build, spec = buildSpec(build)) { this.build = build; this.spec = spec; if (!this.car) { this.car = new Car(build); this.scene.add(this.car.group); } this.car.apply(build, spec); this.place(); return spec; }
  // parked in the workshop the axles sit at z = 0 and 2.67; on the road the origin is the centre of gravity
  place() { if (this.mode === 'garage') { this.car.group.position.set(0, 0, this.spec.a); this.car.group.rotation.set(0, 0, 0); } }

  garage() {
    if (this.mode === 'garage') return; this.leave(); this.mode = 'garage'; this.shop ||= buildWorkshop(this.r); this.scene.add(this.shop.group);
    Object.assign(this.scene, { environment: this.shop.env, environmentIntensity: 1, fog: null, background: new THREE.Color('#c9cecb') }); this.r.toneMappingExposure = 1; this.r.shadowMap.enabled = false; this.place(); this.car.inside(false); this.car.shade(null, 1, .16); this.look('home', true);
  }
  drive(site, opt = {}) {
    this.leave(); this.mode = 'drive'; this.r.shadowMap.enabled = this.quality !== 'low'; this.world = makeWorld(this.r, this.scene, site, { ...opt, shadows: this.quality !== 'low' }); this.car.openTo = this.car.open = 0; this.car.xray(false);
    const { p, env } = this.world.sky, night = !!p.lights; this.car.shade(p.cabin ? env : null, p.cabin, night ? 0 : .2); this.blob ||= contact(); this.blob.material.opacity = night ? .8 : .62; this.blob.renderOrder = night ? 3 : 1; this.car.group.add(this.blob); this.blob.position.set(0, .012, CARZ(this.spec));
    if (night) { this.beams = beams(this.car.body); this.car.body.updateMatrixWorld(true); } this.sun = this.sky = 1;
    if (!this.world.far) { this.cam.near = .05; this.cam.far = 2400; this.cam.updateProjectionMatrix(); }
    this.eye = { x: 0, y: 0, z: 0, yaw: null, p: 0, sx: 0, sy: 0 }; return this.world;
  }
  leave() {
    this.shop?.group.removeFromParent(); if (this.world) { this.world.dispose(); this.world = null; this.car.shade(null); } this.blob?.removeFromParent(); for (const l of this.beams || []) { l.target.removeFromParent(); l.removeFromParent(); l.dispose(); } this.beams = null;
    const c = this.cam; c.up.set(0, 1, 0); if (c.parent !== this.scene) this.scene.add(c); c.layers.set(0); c.near = .05; c.far = 2400; c.updateProjectionMatrix();
  }

  // ---- garage camera
  look(name, now) { const v = LOOK[name]; this.at = name; if (!v) { this.goal = { cabin: true }; this.head = { yaw: 0, pitch: -.16 }; return; } this.goal = { t: V(v[0], v[1], v[2]), yaw: v[3], pitch: v[4], dist: v[5] }; const o = this.orbit; let d = (this.goal.yaw - o.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; this.goal.yaw = o.yaw + d; if (now) { Object.assign(o, { yaw: this.goal.yaw, pitch: v[4], dist: v[5] }); o.t.copy(this.goal.t); this.goal = null; } }
  drag(dx, dy) { if (this.goal?.cabin) { this.head.yaw += dx * .0042; this.head.pitch = clamp(this.head.pitch + dy * .0036, -1.1, .7); return; } const o = this.orbit; if (this.goal) { o.t.copy(this.goal.t); this.goal = null; } o.yaw -= dx * .0072; o.pitch = clamp(o.pitch + dy * .005, -.02, 1.35); }
  zoom(k) { if (this.goal?.cabin) return; const o = this.orbit; if (this.goal) { o.dist = this.goal.dist; this.goal = null; } o.dist = clamp(o.dist * k, 1.6, 10); }
  garageCam(dt) {
    const c = this.cam, o = this.orbit, g = this.goal;
    if (g?.cabin) { const e = D(...EYE); if (c.parent !== this.car.body) this.car.body.add(c); c.position.set(e.x - .02, e.y - .02, e.z + .06); c.rotation.set(this.head.pitch, this.head.yaw + .10, 0, 'YXZ'); this.fov(this.w / this.h < 1.25 ? 72 : 58); return; }
    if (c.parent !== this.scene) { this.scene.add(c); } if (g) { const k = 1 - Math.exp(-dt * 5.5); o.yaw += (g.yaw - o.yaw) * k; o.pitch += (g.pitch - o.pitch) * k; o.dist += (g.dist - o.dist) * k; o.t.lerp(g.t, k); if (Math.abs(g.yaw - o.yaw) + Math.abs(g.dist - o.dist) < .004) this.goal = null; }
    const fit = clamp(1.62 / (this.w / this.h), 1, 1.7), d = o.dist * (o.dist > 4 ? fit : 1 + (fit - 1) * .5), cp = Math.cos(o.pitch); c.position.set(o.t.x + Math.sin(o.yaw) * cp * d, Math.max(.12, o.t.y + Math.sin(o.pitch) * d), o.t.z - Math.cos(o.yaw) * cp * d); c.lookAt(o.t); if (this.w < 620) c.translateX(d * .03); this.fov(32); this.shop.update(c);
  }
  fov(v) { if (Math.abs(this.cam.fov - v) > .02) { this.cam.fov = v; this.cam.updateProjectionMatrix(); } }

  // ---- on the road. s: Session
  driveCam(s, dt) {
    const c = this.cam, v = s.car, e = this.eye, car = this.car, asp = this.w / this.h, speed = Math.abs(v.u), jolt = Math.min(1, s.scrape) * .02 + (v.on && v.rpm < 640 ? .004 : v.on ? .00035 : 0) + (v.cut ? .0012 : 0) + speed * .000035; e.t = (e.t || 0) + dt; const nx = Math.sin(e.t * 91) + Math.sin(e.t * 47), ny = Math.sin(e.t * 83 + 1) + Math.sin(e.t * 61);
    e.ax = damp(e.ax || 0, clamp(v.ax, -12, 12), 7, dt); e.ay = damp(e.ay || 0, clamp(v.ay, -12, 12), 7, dt);
    if (this.view === 'dash') {                                                       // leaning in to read the dials
      if (c.parent !== car.body) car.body.add(c); const p = D(EYE[0] - 180, EYE[1], EYE[2] - 75); c.position.set(p.x + e.ay * .0016 + nx * jolt * .5, p.y + ny * jolt * .5, p.z + e.ax * .002); c.rotation.set(-.215 - v.th * .2 + ny * jolt * .2, 0, v.phi * .2, 'YXZ'); this.fov(clamp(2 * Math.atan(Math.tan(23 * Math.PI / 180) / asp) * 180 / Math.PI, 22, 50)); return;
    }
    if (this.view === 'cabin' || this.view === 'hood') {
      if (c.parent !== car.body) car.body.add(c); const h = 2 * Math.atan(Math.tan((this.view === 'cabin' ? 78 : 74) * Math.PI / 360) / asp) * 180 / Math.PI; e.look = damp(e.look || 0, clamp(v.ctl.steer * .55 - v.r * .10, -.5, .5), 5, dt);
      if (this.view === 'cabin') { const p = D(...EYE); c.position.set(p.x + e.ay * .0032 + nx * jolt, p.y + ny * jolt, p.z + e.ax * .0042 + .015); c.rotation.set(-.075 - v.th * .35 + e.ax * .0022 + ny * jolt * .4 + (asp < 1.3 ? -.045 : 0), -e.look * .5, v.phi * .35 + nx * jolt * .3, 'YXZ'); this.fov(clamp(h, 45, 66) + Math.min(6, speed * .08)); }
      else { c.position.set(0, 1.12 + ny * jolt, .10); c.rotation.set(-.055, -e.look * .25, 0, 'YXZ'); this.fov(clamp(h, 44, 66) + Math.min(8, speed * .1)); }
      return;
    }
    if (c.parent !== this.scene) this.scene.add(c); const g = car.group, yaw = v.yaw; if (e.yaw === null || e.yaw === undefined) { e.yaw = yaw; e.pos = g.position.clone(); }
    if (this.view === 'orbit') { const o = this.free ||= { yaw: .6, pitch: .16, dist: 6.2 }, a = yaw + Math.PI + o.yaw, cp = Math.cos(o.pitch), d = o.dist * clamp(1.5 / asp, 1, 1.5); c.position.set(g.position.x - Math.sin(a) * cp * d * -1, g.position.y + .7 + Math.sin(o.pitch) * d, g.position.z + Math.cos(a) * cp * d); c.lookAt(g.position.x, g.position.y + .65, g.position.z); this.fov(38); return; }
    let dy = yaw - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * (1 - Math.exp(-dt * (3.2 + speed * .12))); const back = 5.7 * clamp(1.25 / asp, 1, 1.3) + e.ax * -.035 + speed * .006, sl = v.road.slopeF, a = e.yaw;
    const bx = Math.sin(a) * back, bz = Math.cos(a) * back; c.position.set(g.position.x + bx + nx * jolt * .6, g.position.y + 1.86 - sl * back * .85 + ny * jolt * .6, g.position.z + bz); e.gy = damp(e.gy ?? 0, sl, 5, dt); c.up.set(0, 1, 0); c.lookAt(g.position.x - Math.sin(a) * 4.5, g.position.y + .80 + e.gy * 4.5, g.position.z - Math.cos(a) * 4.5); this.fov((asp < 1.3 ? 56 : 46) + Math.min(12, speed * .16));
  }
  pose(s, dt) {
    const v = s.car, g = this.car.group, o = s.at; g.position.set(v.x, o.y, v.z); g.rotation.set(Math.atan(v.road.slopeF), v.yaw, -Math.atan(v.road.slopeL), 'YXZ'); this.car.pose(v, dt, { lever: s.lever, el: s.el });
    const e = s.el.out, lamp = this.lampOut ||= {}; Object.assign(lamp, e, { brake: v.ctl.brake > .03, reverse: v.gear < 0 && s.el.key > 1 }); this.car.lights(lamp); if (this.beams) { const [lo, hi] = this.beams; lo.intensity = e.low ? lo.userData.power : 0; hi.intensity = e.high ? hi.userData.power : 0; lo.color.copy(this.car.M.projector.emissive); hi.color.copy(this.car.M.highBulb.emissive); } this.car.group.updateMatrixWorld(true);
  }

  // engine: a Vehicle idling in the workshop, for the needles and the shake
  frame(dt, s, engine, el) {
    if (this.mode === 'garage') { this.car.pose(null, dt, { engine, el }); this.car.lights(el ? el.out : {}); if (engine) { const e = this.shake = (this.shake || 0) + dt; if (engine.on) this.car.pivot.rotation.z = Math.sin(e * 74) * .0007 * (engine.rpm < 1100 ? 1 : .3); } this.garageCam(dt); this.cam.updateMatrixWorld(true); this.camAt ||= V(0, 0, 0); this.cam.getWorldPosition(this.camAt); this.car.group.updateMatrixWorld(true); this.car.bloom(.3, this.camAt); }
    else if (this.mode === 'drive' && s) { this.pose(s, dt); this.driveCam(s, dt); this.cam.updateMatrixWorld(true); this.camAt ||= V(0, 0, 0); this.cam.getWorldPosition(this.camAt); this.car.bloom(this.beams ? 1 : .22, this.camAt); const v = s.car; this.world.update({ x: v.x, y: s.at.y, z: v.z, cam: { position: this.camAt }, dt, s }); this.shadeCar(s, dt); }
    else return; this.paint();
  }
  // tunnels, bridges and trees take the light off the car as well as off the road
  shadeCar(s, dt) {
    const w = this.world, q = w.light ? w.light(s.at.s, s.at.d) : null, k = Math.min(1, dt * 14); if (!q) return; this.sun += (q[0] - this.sun) * k; this.sky += (q[1] - this.sky) * k; if (Math.abs(q[1] - this.sky) < .002) this.sky = q[1];
    this.car.under(this.sun, this.sky); this.scene.environmentIntensity = w.sky.p.env * this.sky; w.sun.shadow.intensity = this.sun; this.blob.material.opacity = (w.sky.p.lights ? .8 : .62) * (.7 + .3 * this.sun);
  }
  // The New Territories are too deep for one drawing: the far country first, then everything near in front of it
  paint() {
    const r = this.r, c = this.cam, S = this.scene, w = this.mode === 'drive' && this.world; if (!w?.far) return r.render(S, c);
    const shadows = r.shadowMap; c.near = w.far * .98; c.far = 30000; c.updateProjectionMatrix(); c.layers.set(FAR); shadows.autoUpdate = false; r.autoClear = true; r.render(S, c);
    c.near = .1; c.far = w.far; c.updateProjectionMatrix(); c.layers.set(0); r.autoClear = false; r.clearDepth(); S.matrixWorldAutoUpdate = false; shadows.needsUpdate = true; r.render(S, c); S.matrixWorldAutoUpdate = true; shadows.autoUpdate = r.autoClear = true;
  }
  // keep the frame rate up by trading pixels, a step at a time
  // (a phone in low-power mode is held at 30 frames a second; then fewer pixels would not help, so put them back)
  tune(ms) {
    if (this.quality !== 'auto' || ms > 250) return; this.acc += ms; if (++this.cnt < 45) return; const a = this.acc / this.cnt, was = this.dpr, held = a > 32 && a < 34.6; this.acc = this.cnt = 0;
    if (held && this.capped) return; if (held && was <= this.top * .75) { this.capped = true; this.dpr = this.top; } else if (a > 23) { this.top ||= was; this.dpr = Math.max(.9, was * .86); this.calm = 0; this.capped = false; } else if (a < 17.4) { if (++this.calm > 4) { this.dpr = Math.min(this.dprMax, was * 1.08); this.calm = 0; } } else this.calm = 0;
    if (was !== this.dpr) this.size(this.w, this.h);
  }
  setQuality(q) { this.quality = q; this.top = 0; this.capped = false; this.dpr = q === 'high' ? this.dprMax : q === 'low' ? Math.min(1, this.dprMax) : Math.min(this.dprMax, 1.75); this.calm = 0; this.size(this.w, this.h); }
}
const CARZ = spec => 1.335 - spec.a;
void G;
