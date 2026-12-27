// The two real roads as something to look at: the country, the road ahead of the car, the signs, everybody else.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Land } from './land.js';
import { Motorway } from './motorway.js';
import { HillRoad } from './hillroad.js';
import { Boards } from './boards.js';
import { Fleet } from './cars.js';
import { motorway, hill } from './course.js';

export function buildReal(id, map, sky, { night = false, traffic = true, from } = {}) {
  const two = id === 'highway', course = two ? motorway(map, from) : hill(map), group = new THREE.Group(), land = new Land(map, sky, { night }), boards = new Boards(map, night);
  const road = new (two ? Motorway : HillRoad)(map, { night, boards, sun: night ? null : sky.sun, line: course.line, ends: course.ends }), at = {}; let fleet = null; road.prime(course.spawn.s); group.add(land.group, road.group);
  return {
    ...course, traffic: two && traffic, group, far: 800, tubes: two, lampAt: (s, o) => road.lampAt(s, o),
    studs: night ? { aim(...a) { for (const g of road.live.values()) g.userData.studs?.aim(...a); } } : null,
    // how much sun and sky reach the car here: [sun, sky]
    light: (s, d, o = at) => road.light(s, d, o),
    // the vehicles belong to the session; they are drawn from the first frame that has them
    update(o) { const s = o.s; land.update(o.dt, s.at.s); road.update(s.at.s, s.dir); if (s.others && !fleet) group.add((fleet = new Fleet(s.others, night)).group); fleet?.update(course, map); },
    dispose() { road.dispose(); boards.dispose(); land.dispose(); },
  };
}
