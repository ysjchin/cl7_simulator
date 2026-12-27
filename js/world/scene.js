// One place for the world's light, air and backdrop; the places themselves live in their own files.
import * as THREE from '../../vendor/three/three.module.min.js';
import { makeSky } from './sky.js';
import { buildLane } from './lane.js';
import { buildReal } from './real.js';
import { mapOf } from './sites.js';
import { FAR } from './land.js';
import { Skid } from './skid.js';
import { smooth } from './build.js';

export function makeWorld(renderer, scene, id, opt = {}) {
  const map = mapOf(id, opt.back), night = !!opt.night, sky = makeSky(renderer, map ? night ? 'nightFar' : 'dayFar' : night ? 'nightStreet' : 'street'), p = sky.p, site = map ? buildReal(id, map, sky, opt) : buildLane(opt);
  const root = new THREE.Group(); root.add(site.group, sky.dome); scene.add(root);
  scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar); scene.environment = sky.env; scene.environmentIntensity = p.env; renderer.toneMappingExposure = p.exposure;
  // the real country is drawn in two goes, far and near, so nothing may wipe the picture in between
  scene.background = site.far ? null : new THREE.Color(p.fog); if (site.far) { renderer.setClearColor(p.fog); sky.dome.layers.set(FAR); sky.dome.scale.setScalar(12000); }
  const hemi = new THREE.HemisphereLight(...p.hemi), sun = new THREE.DirectionalLight(p.sunColour, p.sunPower); root.add(hemi, sun, sun.target);
  sun.castShadow = opt.shadows !== false && !p.lights; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 40 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
  // the nearest lamp really shines, so its light slides over the bonnet; the others are painted on the road
  let post = null; if (p.lights && site.lampAt || site.tubes) { post = new THREE.PointLight('#ffb878', 0, 24, 1.5); root.add(post); }
  // both goes see the same lights, or the shaders would be swapped twice a frame
  if (site.far) for (const l of [hemi, sun, post]) l?.layers.enable(FAR);
  const skid = new Skid({ night }); root.add(skid.group);
  const out = {}, w = { id, ...site, sky, sun, hemi,
    // height, slope and grip under the car
    query(x, z, hint) { const o = site.road.locate(x, z, hint, out); return o; },
    update(o) {
      sky.dome.position.copy(o.cam.position); sun.target.position.set(o.x, o.y, o.z); sun.position.copy(sun.target.position).addScaledVector(sky.sun, 20); site.update?.(o);
      if (post) { const q = site.lampAt(o.s.at.s), near = smooth(18, 5, Math.abs(q.ds)); post.position.set(q.x, q.y - .15, q.z); post.color.set(q.tube ? '#fff0d6' : '#ffb878'); post.intensity = q.tube ? 24 * near : p.lights ? 30 * Math.max(1, (q.y - o.y) / 7.6) ** 1.5 * near : 0; } site.studs?.aim(o.x, o.y, o.z, o.s.car.yaw, o.s.el.out); skid.update(o.dt, o.s, site.light ? site.light(o.s.at.s, o.s.at.d)[1] : 1);
    },
    dispose() { scene.remove(root); skid.dispose(); site.dispose?.(); root.traverse(q => { q.geometry?.dispose(); for (const m of [q.material].flat()) if (m) { for (const k of ['map', 'emissiveMap', 'alphaMap']) m[k]?.dispose(); m.dispose(); } }); sky.dispose(); scene.environment = null; scene.fog = null; sun.shadow.map?.dispose(); },
  };
  return w;
}
