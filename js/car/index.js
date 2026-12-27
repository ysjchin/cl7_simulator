// Puts the CL7 together, swaps parts, and poses it from the physics.
// Car space: x right, y up, z rearward, ground under the front axle at the origin.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Shop } from './surface.js';
import { buildBody } from './body.js';
import { makeMaterials, canvasTex, PAINT, LIGHT } from './materials.js';
import { makeAtlas } from './atlas.js';
import { buildDetails, buildBadges, buildPlates } from './details.js';
import { LIP, SKIRT, REARLIP, WING, TIPS, HOOD } from './aero.js';
import { buildWheel, buildBrake } from './wheels.js';
import { buildCabin, buildSteering, buildIgnition, buildAudio, buildKnob, buildSeats, buildRear, WHEEL, LEVER, CLUSTER, EYE } from './cabin.js';
import { buildCluster } from './cluster.js';
import { buildBay, buildUnder } from './engine.js';
import { D } from './kit.js';
import { optionOf } from '../data/parts.js';
import { CAR } from '../data/car.js';

export { EYE };
let haloT = null; const haloTex = () => haloT ||= canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(.08, 'rgba(255,255,255,.55)'); r.addColorStop(.25, 'rgba(255,255,255,.16)'); r.addColorStop(.6, 'rgba(255,255,255,.035)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const PIVOT = .32;                                                        // height the body rolls about
const CABIN = ['dash', 'door', 'leather', 'suede', 'cloth', 'seatSide', 'carpet', 'headliner', 'dashTrim', 'silver'];
const SEE_THROUGH = ['paint', 'paintHood', 'carbon', 'hoodUnder', 'black', 'liner', 'glassF', 'glassS', 'glassB', 'glassR', 'ceramic', 'sash', 'gloss', 'headliner', 'dash', 'dashTrim', 'silver', 'door', 'cloth', 'seatSide', 'suede', 'carpet', 'leather', 'lens', 'tailRed', 'tailStop', 'tailAmberL', 'tailAmberR', 'tailClear', 'indicatorL', 'indicatorR', 'turnL', 'turnR', 'posPanel', 'visor', 'grilleBar', 'paintDark', 'titanium', 'lampBlack', 'bayWhite', 'honeycomb', 'darkChrome', 'gap', 'decal', 'plate', 'plateLit', 'atlasCard', 'reflector', 'badge', 'badgeBack', 'reflex'];
// lever positions seen from the driver's seat: [across, fore-aft]
const PARKED = { key: 0, dial: { glow: .3, sweep: 0, fuel: 0, temp: 0 }, lit: {}, odo: 0, km: 0 };                // nobody in the car
export const GATE = { 0: [0, 0], 1: [-1, -1], 2: [-1, 1], 3: [0, -1], 4: [0, 1], 5: [1, -1], 6: [1, 1], '-1': [1.75, 1] };

// where light spills from a lamp: [lamp switch, x, y, z, size, colour]; x is mirrored unless the switch has a side
const HALO = [['low', .654, .655, -.70, 1.5, '#fff0d0'], ['high', .530, .641, -.75, 1.7, '#fff4e0'], ['fog', .613, .384, -.83, .55, '#fff0d0'], ['small', .738, .680, -.60, .55, '#ff9a4a'], ['turn', .612, .661, -.76, .75, '#ff8a14'], ['turn', .680, .849, 3.51, .62, '#ff7a10'], ['small', .531, .853, 3.57, .42, '#ff1a10'], ['brake', .500, .853, 3.58, .95, '#ff1a10'], ['reverse', .322, .845, 3.60, .6, '#ffffff'], ['turn', .905, .985, .655, .32, '#ff8a14']];

export class Car {
  constructor(build) {
    this.group = new THREE.Group();                                       // sits on the road, origin under the centre of gravity
    this.root = new THREE.Group(); this.group.add(this.root);             // shifts the axles so the origin is the cg
    this.pivot = new THREE.Group(); this.root.add(this.pivot);
    this.body = new THREE.Group(); this.pivot.add(this.body);
    this.atlas = makeAtlas(build.plate); const M = this.M = makeMaterials(this.atlas);
    const shop = new Shop(), hood = new Shop(), low = { front: new Shop(), rear: new Shop(), visor: new Shop() };
    Object.assign(this, buildBody(shop, hood, low)); buildDetails(shop, this, this.atlas);
    this.body.add(shop.build(M), buildCabin(M, this.atlas));
    this.low = {}; for (const k in low) this.body.add(this.low[k] = low[k].build(M));
    // bonnet on its hinge
    this.hinge = new THREE.Group(); this.hinge.position.copy(D(262, 0, 930)); this.hoodIn = new THREE.Group(); this.hoodIn.position.copy(this.hinge.position).negate(); this.hinge.add(this.hoodIn); this.body.add(this.hinge);
    this.hoodIn.add(hood.build(M)); this.paintHood = M.paintHood; this.hoodSkin = this.hoodIn.children[0].children.find(m => m.name === 'paintHood'); this.hoodLining = this.hoodIn.children[0].children.filter(m => m.name === 'hoodUnder');
    // cluster, steering wheel and lever move
    this.cluster = buildCluster(); this.cluster.group.position.copy(D(...CLUSTER.c)); this.cluster.group.rotation.x = -CLUSTER.tilt; this.ignition = buildIgnition(M); this.body.add(this.cluster.group, this.ignition.group);
    const tilt = new THREE.Group(); tilt.position.copy(D(...WHEEL.c)); tilt.rotation.x = -WHEEL.tilt; this.rim = new THREE.Group(); tilt.add(this.rim); this.body.add(tilt);
    this.lever = new THREE.Group(); this.lever.position.copy(D(...LEVER.c)); this.body.add(this.lever); this.gate = [0, 0];
    this.bayGroup = new THREE.Group(); this.underGroup = new THREE.Group(); this.body.add(this.bayGroup, this.underGroup);
    this.wheels = [0, 1, 2, 3].map(i => {                                 // FL FR RL RR
      const side = i & 1 ? 1 : -1, knuckle = new THREE.Group(), flip = new THREE.Group(), spin = new THREE.Group(), still = new THREE.Group();
      flip.rotation.y = side < 0 ? Math.PI : 0; flip.add(still, spin); knuckle.add(flip); knuckle.rotation.order = 'YZX'; this.root.add(knuckle);
      return { side, front: i < 2, knuckle, spin, still, a: 0 };
    });
    this.halo = HALO.flatMap(([k, x, y, z, size, c]) => [1, -1].map(f => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); sp.position.set(f * x, y, z); sp.scale.setScalar(size); sp.visible = false; sp.renderOrder = 6; sp.userData = { k: k === 'turn' ? f > 0 ? 'right' : 'left' : k, n: new THREE.Vector3(f * .42, .05, z < .9 ? -1 : 1).normalize() }; this.body.add(sp); return sp; })); this.haze = 0;
    this.slots = {}; this.open = 0; this.openTo = 0; this.xrayOn = false; this.drop = 0; this.lampState = {};
    this.apply(build);
  }

  // one swappable group; rebuilt only when `key` changes
  slot(id, key, parent, make) {
    const s = this.slots[id]; if (s && s.key === key) return s.obj;
    if (s) { s.obj.parent?.remove(s.obj); s.obj.traverse(o => o.geometry?.dispose()); }
    const obj = make(); this.slots[id] = { key, obj }; if (parent) parent.add(obj); return obj;
  }
  shopGroup(fn) { const s = new Shop(); fn(s); return s.build(this.M); }

  apply(build, spec) {
    const P = build.parts, M = this.M, k = (...ids) => ids.map(i => P[i]).join();
    this.build = build; if (spec) this.spec = spec;
    const on = (id, table, parent, ...a) => this.slot(id, P[id], parent, () => this.shopGroup(s => table[P[id]](s, ...a)));
    on('lip', LIP, this.body, this.probe); on('skirt', SKIRT, this.body, this.probe); on('rearlip', REARLIP, this.body, this.probe);
    this.low.front.visible = P.lip !== 'kit'; this.low.rear.visible = P.rearlip !== 'kit' && P.rearlip !== 'arch'; this.low.visor.visible = P.visor === 'smoke';
    on('wing', WING, this.body, this.probe, this.bootAt); this.slot('exhaust', k('exhaust', 'rearlip'), this.body, () => this.shopGroup(s => TIPS[P.exhaust](s, P.rearlip)));
    for (const h of this.halo) if (h.userData.k === 'fog') { const p = P.lip === 'kit' ? [.613, .384, -.83] : [.499, .406, -.89]; h.position.set(Math.sign(h.position.x) * p[0], p[1], p[2]); }
    this.slot('badges', P.badge === 'accord' ? 'accord' : 'euroR', this.body, () => this.shopGroup(s => buildBadges(s, this, this.atlas, P.badge)));
    this.slot('plates', build.plateStyle || 'square', this.body, () => this.shopGroup(s => buildPlates(s, this, this.atlas, build.plateStyle || 'square'))); on('hood', HOOD, this.hoodIn, this.probe, this.hoodAt);
    const pc = PAINT[P.paint] || PAINT.black; for (const m of [M.paint, M.paintHood]) { m.color.set(pc.color); m.roughness = pc.roughness; m.metalness = pc.metalness; m.clearcoatRoughness = pc.coat; m.sheen = pc.sheen; m.envMapIntensity = pc.env; } M.paintDark.color.set(pc.dark); M.bayWhite.color.set(pc.bay); M.hoodUnder.color.set(pc.bay);
    this.hoodSkin.material = P.hood === 'oem' ? this.paintHood : M.carbon;
    this.slot('seat', P.seat, this.body, () => buildSeats(M, this.atlas, P.seat)); this.slot('rear', P.strip, this.body, () => buildRear(M, this.atlas, P.strip));
    this.slot('steer', P.steer, this.rim, () => buildSteering(M, this.atlas, P.steer)); this.slot('knob', P.knob, this.lever, () => buildKnob(M, this.atlas, P.knob)); this.slot('audio', P.audio, this.body, () => buildAudio(M, this.atlas, P.audio));
    this.slot('bay', k('intake', 'header', 'base', 'boost', 'brace'), this.bayGroup, () => buildBay(M, this.atlas, build)); this.slot('under', k('exhaust', 'clutch', 'lsd', 'susp', 'arb'), this.underGroup, () => buildUnder(M, build));
    const wk = k('wheel', 'tyre'), bk = k('brake');
    this.wheels.forEach((w, i) => {
      this.slot('w' + i, wk, w.spin, () => i ? this.slots.w0.obj.clone() : buildWheel(M, build));
      if (this.slots['b' + i]?.key !== bk) { const b = buildBrake(M, build, w.front); this.slot('b' + i, bk, w.still, () => b.still); this.slot('d' + i, bk, w.spin, () => b.turn); }
    });
    // colours and glass
    const c = id => optionOf(build, id).c;
    M.wheel.color.set(c('wheelColour')); const painted = P.wheelColour === 'white' || P.wheelColour === 'black'; M.wheel.metalness = painted ? .1 : .55; M.wheel.roughness = P.wheelColour === 'black' ? .6 : .3;
    M.caliper.color.set(c('caliper')); M.badgeBack.color.set(P.badge === 'chrome' ? '#0c0d0e' : '#c8101e');
    M.projector.emissive.set(c('lamp')); M.fogLens.emissive.set(c('fog')); for (const h of this.halo) if (h.userData.k === 'fog') h.material.color.set(c('fog')); else if (h.userData.k === 'low') h.material.color.set(c('lamp'));           // main beam and position lamps stay warm: they are ordinary bulbs
    const dark = { none: [.34, .42, '#a9c0b6', '#8fa89d'], mid: [.34, .74, '#a9c0b6', '#2b302e'], dark: [.34, .93, '#a9c0b6', '#0c0e0e'] }[P.tint];
    M.glassS.opacity = dark[0]; M.glassB.opacity = M.glassR.opacity = dark[1]; M.glassB.color.set(dark[3]); M.glassR.color.set(dark[3]);
    if (this.plate !== build.plate) { this.plate = build.plate; this.atlas.setPlate(build.plate); }
    // stance
    const s = this.spec; if (s) {
      const R = s.tyre.R / .988; this.R = R; this.root.position.z = -s.a; this.drop = s.susp.drop; this.rideY = R - .3126 - this.drop;
      for (const w of this.wheels) {
        const cam = (w.front ? s.susp.camF : s.susp.camR) * Math.PI / 180, out = CAR.trackF / 2 + (s.rimWidth - 7) * .008;
        w.knuckle.position.set(w.side * (out + Math.sin(cam) * .0), R, w.front ? 0 : CAR.wheelbase); w.camber = -w.side * cam;
      }
    }
    this.pose(null, 0);
    return this;
  }

  // v is a Vehicle (or null for a parked car), look = {steer, gear, headlamps...}
  pose(v, dt, look = {}) {
    const steer = v ? v.ctl.steer : look.steer || 0, lock = CAR.steerLock * Math.PI / 180;
    // the body floats on its springs while each wheel follows the road; the arms lean the wheels a little as it rolls
    this.pivot.position.set(0, PIVOT + (this.rideY || 0) + (v ? v.hv : 0), CAR.wheelbase * .39);
    this.body.position.set(0, -PIVOT, -CAR.wheelbase * .39);
    this.pivot.rotation.set(v ? v.th : 0, 0, v ? -v.phi : 0);
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i]; if (v) w.a += v.w[i] * dt;
      w.knuckle.position.y = (this.R || .32) + (v ? v.zw[i] : 0); w.knuckle.rotation.y = w.front ? -steer * lock : 0; w.knuckle.rotation.z = (w.camber || 0) - (v ? v.phi * .4 : 0); w.spin.rotation.x = -w.a * w.side;
    }
    this.rim.rotation.z = -steer * lock * CAR.steerRatio;
    const want = look.lever || GATE[v ? v.gear : 0], kk = dt ? Math.min(1, dt * 16) : 1;
    this.gate[0] += (want[0] - this.gate[0]) * kk; this.gate[1] += (want[1] - this.gate[1]) * kk;
    this.lever.rotation.set(this.gate[1] * .21, 0, -this.gate[0] * .15);
    this.gauges(look.engine || v, look.el, dt);
    // bonnet
    if (this.open !== this.openTo) { const d = this.openTo - this.open; this.open = Math.abs(d) < .004 || !dt ? this.openTo : this.open + d * Math.min(1, dt * 5); }
    this.hinge.rotation.x = this.open * .92; this.bayGroup.visible = this.open > .01 || this.xrayOn; this.underGroup.visible = this.bayGroup.visible; for (const m of this.hoodLining) m.visible = this.open > .01;
  }

  // needles, warning lights and the key in its switch
  gauges(v, el = PARKED, dt = 0) { this.cluster.set({ rpm: v ? v.rpm : 0, kmh: v ? v.kmh : 0, odo: el.odo, trip: el.km, dial: el.dial, lit: el.lit }); this.ignition.turn(v && v.crank > 0 ? 3 : el.key, dt); }

  // small, low, high, fog, brake, reverse, left, right: on or off
  lights(o) {
    const key = ['small', 'low', 'high', 'fog', 'brake', 'reverse', 'left', 'right'].map(k => o[k] ? 1 : 0).join(''); if (key === this.lightKey) return; this.lightKey = key;
    const M = this.M, set = (m, v) => { M[m].emissiveIntensity = v; }; set('projector', o.low ? 5 : 0); set('highBulb', o.high ? 6 : 0); set('posBulb', o.small ? 2.5 : 0); set('posPanel', o.small ? 1.5 : 0); set('plateLit', o.small ? .55 : 0); set('fogLens', o.fog ? 1.5 : 0);
    set('tailRed', o.small ? .25 : 0); set('tailStop', o.brake ? 3.2 : o.small ? .7 : 0); set('stopHigh', o.brake ? 4 : 0); set('tailClear', o.reverse ? 1.6 : 0);
    for (const [k, n] of [['left', 'L'], ['right', 'R']]) { set('indicator' + n, o[k] ? 2.2 : 0); set('turn' + n, o[k] ? 3 : 0); set('tailAmber' + n, o[k] ? 2.2 : 0); }
    for (const h of this.halo) h.visible = !!o[h.userData.k] && this.haze > 0;
  }

  // how strongly lamps bloom: next to nothing in daylight, a lot at night, and only seen from the side they shine to
  bloom(v, cam) {
    if (v !== this.haze) { this.haze = v; this.lightKey = ''; } const e = this.eyeAt ||= new THREE.Vector3(); this.body.worldToLocal(e.copy(cam)); for (const h of this.halo) { if (!h.visible) continue; const c = (this.toEye ||= new THREE.Vector3()).subVectors(e, h.position).normalize().dot(h.userData.n); h.material.opacity = v * Math.max(0, Math.min(1, c * 1.8 - .25)); }
  }

  xray(on) {
    if (on === this.xrayOn) return; this.xrayOn = on;
    for (const n of SEE_THROUGH) { const m = this.M[n]; if (!m) continue;
      if (on) { m.userData.was = { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, alphaTest: m.alphaTest }; m.transparent = true; m.opacity = ['paint', 'paintHood', 'carbon'].includes(n) ? .13 : .045; m.depthWrite = false; m.alphaTest = 0; }
      else if (m.userData.was) Object.assign(m, m.userData.was);
      m.needsUpdate = true; }
    this.pose(null, 0);
  }
  // hide what a camera inside the car should not see, or does not need
  // the roof keeps most of the sky off the dashboard, so the cabin gets its own, weaker reflection. lift: daylight thrown back up at the roof lining
  shade(env, k = 1, lift = 0) { const M = this.M; this.inEnv = k; this.inLift = lift; for (const n of CABIN) Object.assign(M[n], { envMap: env, envMapIntensity: k }); M.headliner.emissive.set('#b9b5ac'); M.headliner.emissiveIntensity = lift; this.under(1, 1); }
  // how much sun and sky reach the car where it is now, 1 in the open
  under(sun, sky) { LIGHT.uSun.value = sun; if (sky === LIGHT.uSky.value && sky === this.sky) return; LIGHT.uSky.value = this.sky = sky; for (const n of CABIN) this.M[n].envMapIntensity = this.inEnv * sky; this.M.headliner.emissiveIntensity = this.inLift * sky; }
  inside(on) { this.M.headliner.side = THREE.DoubleSide; this.cockpit = on; }
  dispose() { this.cluster.dispose(); this.group.traverse(o => { if (o.isSprite) o.material.dispose(); else o.geometry?.dispose(); }); for (const m of Object.values(this.M)) m.dispose(); }
}
