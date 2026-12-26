// Measures a build the honest way: by driving it. Used on the job sheet and the dyno report.
import { Vehicle } from './vehicle.js';
import { buildSpec, dyno } from './spec.js';
import { accelTest, brakeTest, gripTest, topSpeed } from './driver.js';

// the quick part, fine to call while a list is being drawn
export function onPaper(build) { const s = buildSpec(build), d = dyno(s); return { ps: d.power.ps, psAt: d.power.rpm, nm: d.torque.nm, nmAt: d.torque.rpm, kg: s.mass, points: d.points, vtec: s.engine.vtec, limiter: s.engine.limiter }; }
export function measure(build) { const s = buildSpec(build), a = accelTest(Vehicle, s); return { ...onPaper(build), t60: a.t60, t100: a.t100, t400: a.t400, v400: a.v400, stop: brakeTest(Vehicle, s).metres, g: gripTest(Vehicle, s), top: topSpeed(s) }; }
