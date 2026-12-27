// One place for the world's light, air and backdrop; the sites themselves live in their own files.
import * as THREE from '../../vendor/three/three.module.min.js';
import { makeSky } from './sky.js';
import { buildTouge } from './touge.js';
import { buildHighway } from './highway.js';
import { buildLane } from './lane.js';
import { smooth } from './build.js';

const BUILD = { touge: buildTouge, highway: buildHighway, lane: buildLane };
export function makeWorld(renderer, scene, id, opt = {}) {
  const site = BUILD[id](opt), sky = makeSky(renderer, site.sky || 'day'), p = sky.p;
  const root = new THREE.Group(); root.add(site.group, sky.dome); scene.add(root);
  scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar); scene.background = new THREE.Color(p.fog); scene.environment = sky.env; scene.environmentIntensity = p.env; renderer.toneMappingExposure = p.exposure;
  const hemi = new THREE.HemisphereLight(...p.hemi), sun = new THREE.DirectionalLight(p.sunColour, p.sunPower); root.add(hemi, sun, sun.target);
  sun.castShadow = opt.shadows !== false && !p.lights; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 40 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
  // the nearest street lamp really shines, so its light slides over the bonnet; the others are painted on the road
  let post = null; if (p.lights && site.lampAt) { post = new THREE.PointLight('#ffb878', 0, 24, 1.5); root.add(post); }
  const out = {}, w = { id, ...site, sky, sun, hemi,
    // height, slope and grip under the car
    query(x, z, hint) { const o = site.road.locate(x, z, hint, out); return o; },
    update(o) {
      sky.dome.position.copy(o.cam.position); sun.target.position.set(o.x, o.y, o.z); sun.position.copy(sun.target.position).addScaledVector(sky.sun, 20); site.update?.(o);
      if (post) { const q = site.lampAt(o.s.at.s); post.position.set(q.x, q.y - .15, q.z); post.intensity = 30 * Math.max(1, (q.y - o.y) / 7.6) ** 1.5 * smooth(18, 5, Math.abs(q.ds)); } site.studs?.aim(o.x, o.y, o.z, o.s.car.yaw, o.s.el.out);
    },
    dispose() { scene.remove(root); root.traverse(q => { q.geometry?.dispose(); for (const m of [q.material].flat()) if (m) { for (const k of ['map', 'emissiveMap', 'alphaMap']) m[k]?.dispose(); m.dispose(); } }); sky.dispose(); scene.environment = null; scene.fog = null; sun.shadow.map?.dispose(); },
  };
  return w;
}
