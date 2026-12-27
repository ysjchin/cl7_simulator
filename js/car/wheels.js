// Wheels, tyres, discs and calipers. Built once per corner design, axle along x, outer face at +x.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Shop } from './surface.js';
import { V, add, cyl, lathe, loft, slab, rounded, rbox, place, ball, ring } from './kit.js';

const TAU = Math.PI * 2, mm = v => v / 1000;
const spin = g => g.rotateZ(-Math.PI / 2);                                // lathe axis y -> x
// lathe from [x, radius] in mm
const turn = (pts, seg = 60) => spin(lathe(pts.map(p => [mm(p[1]), mm(p[0])]), seg));

// one spoke: sections [radius, side offset, half width, front, depth, chamfer] in mm, base angle in radians
function spoke(shop, mat, secs, base, flip = 1) {
  const S = secs.map(([r, off, w, f, d, c = 3]) => {
    const prof = [[-w, f - d], [-w, f - c], [-w + c, f], [w - c, f], [w, f - c], [w, f - d]];
    return prof.map(([t, x]) => { const T = t + off * flip, R = r, y = R * Math.cos(base) - T * Math.sin(base), z = R * Math.sin(base) + T * Math.cos(base); return V(mm(x), mm(y), mm(z)); });
  });
  shop.geo(mat, loft(S, { closed: false }));
}

const DESIGNS = {
  // factory wheel: five pairs of slim spokes
  oem(shop, R) {
    for (let i = 0; i < 5; i++) for (const f of [-1, 1]) spoke(shop, 'wheel', [[40, 12, 11, 73, 30], [70, 14, 11, 76, 30], [110, 19, 9.5, 82, 28], [155, 27, 9, 86, 26], [195, 36, 10, 86, 22], [R - 3, 42, 14, 85, 16]], i / 5 * TAU, f);
    return { hub: 66, face: 74 };
  },
  six(shop, R) {
    for (let i = 0; i < 6; i++) spoke(shop, 'wheel', [[40, 0, 23, 62, 30, 5], [75, 0, 21, 68, 30, 5], [120, 0, 18.5, 76, 28, 5], [170, 0, 19, 83, 26, 5], [205, 0, 23, 86, 22, 5], [R - 4, 0, 32, 88, 16, 4]], i / 6 * TAU);
    return { hub: 64, face: 63 };
  },
  twelve(shop, R) {
    for (let i = 0; i < 12; i++) spoke(shop, 'wheel', [[45, 0, 10.5, 66, 28], [80, 0, 9.5, 70, 27], [130, 0, 8, 77, 25], [180, 0, 8, 84, 22], [R - 5, 0, 12, 88, 16]], i / 12 * TAU);
    return { hub: 66, face: 66 };
  },
  ten(shop, R) {
    for (let i = 0; i < 10; i++) spoke(shop, 'wheel', [[42, 0, 13, 55, 28], [75, 0, 11, 60, 27], [125, 0, 9, 70, 25], [175, 0, 9, 80, 22], [205, 0, 11, 85, 18], [R - 4, 0, 17, 87, 14]], i / 10 * TAU);
    return { hub: 65, face: 56 };
  },
  // five stems that each split into two curved legs
  y5(shop, R) {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU; spoke(shop, 'wheel', [[34, 0, 17, 50, 30, 5], [62, 0, 13.5, 56, 30, 5], [88, 0, 15, 62, 29, 5], [104, 0, 19, 66, 28, 6]], a);
      for (const f of [-1, 1]) spoke(shop, 'wheel', [[88, 7, 7.5, 62, 28], [112, 14, 7, 67.5, 26], [145, 28, 6.5, 74, 24], [180, 46, 6.5, 80, 22], [R - 17, 67, 9, 85, 16]], a, f);
    }
    return { hub: 60, face: 52, cap: 'gold' };
  },
  mesh(shop, R) {
    for (let i = 0; i < 10; i++) for (const f of [-1, 1]) spoke(shop, 'wheel', [[45, -6, 7, 62, 22], [90, 6, 6.2, 67, 22], [140, 20, 5.6, 73, 20], [185, 33, 5.6, 79, 18], [R - 14, 42, 8, 82, 14]], i / 10 * TAU, f);
    shop.geo('chrome', turn([[84, R - 18], [92, R - 14], [84, R - 6], [92, R + 1]]));
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; shop.geo('steel', spin(cyl(.0035, .006, 6)).applyMatrix4(new THREE.Matrix4().makeTranslation(.087, mm(R - 13) * Math.cos(a), mm(R - 13) * Math.sin(a)))); }
    return { hub: 62, face: 62 };
  },
};

export function buildWheel(M, build) {
  const shop = new Shop(), kind = build.parts.wheel, inch = kind === 'mesh' || kind === 'y5' ? 18 : 17, R = inch * 25.4 / 2, wide = build.parts.tyre === 'oem' ? 215 : 225;
  const To = R + wide * (inch === 18 ? .40 : .45), h = wide / 2, semi = build.parts.tyre === 'semi';
  // tyre
  const tread = semi ? [[62, 0], [30, 7], [-30, 7]] : [[50, 9], [17, 9], [-17, 9], [-50, 9]], T = [[-92, R + 4], [-99, R + 14], [-h, R + (To - R) * .52], [-h + 3, To - 22], [-h + 13, To - 6]];
  const g = tread.filter(t => t[1]).map(t => t[0]).sort((a, b) => a - b); T.push([-h + 24, To - 1.5]);
  for (const x of g) T.push([x - 4.6, To], [x - 4, To - 7], [x + 4, To - 7], [x + 4.6, To]);
  T.push([h - 24, To - 1.5], [h - 13, To - 6], [h - 3, To - 22], [h, R + (To - R) * .52], [99, R + 14], [92, R + 4]);
  const tg = turn(T, 64); shop.geo('tyre', tg);
  shop.geo('tyreLine', turn([[h + .2, R + (To - R) * .62], [h + .6, R + (To - R) * .6], [h + .2, R + (To - R) * .58]], 64));
  // rim
  shop.geo('barrel', turn([[80, R - 6], [60, R - 13], [10, R - 16], [-60, R - 14], [-88, R - 2], [-93, R + 9], [-88, R + 9]], 48));
  shop.geo('wheel', turn([[84, R - 14], [89, R - 5], [91, R + 2], [94, R + 11], [90, R + 13], [87, R + 9], [86, R + 2]], 64));
  const { hub, face, cap = 'capBlack' } = DESIGNS[kind](shop, R);
  shop.geo('wheel', turn([[face - 34, hub + 4], [face - 6, hub + 2], [face - 1, hub - 4], [face, hub - 10], [face - .5, 36], [face - 6, 34], [face - 6, 0.01]], 40));
  shop.geo(cap, turn([[face - 6, 33], [face + 3, 32], [face + 5, 27], [face + 5.6, .01]], 28));
  const H = [[-10, -9], [-10.6, 9.6], [-6, 9.6], [-5.4, 2.2], [5.4, 2.2], [6, 9.6], [10.6, 9.6], [10, -9], [5.6, -9], [5.4, -2], [-5.4, -2], [-5.6, -9]].map(p => p.map(mm));
  if (cap === 'capBlack') shop.geo('chrome', slab(H, .0016).applyMatrix4(place(V(mm(face + 5), 0, 0), 0, Math.PI / 2, 0)));
  for (let i = 0; i < 5; i++) {
    const a = (i + .5) / 5 * TAU, y = .05715 * Math.cos(a), z = .05715 * Math.sin(a), m = new THREE.Matrix4().makeTranslation(mm(face), y, z);
    shop.geo('capBlack', spin(cyl(.0125, .001, 14)).applyMatrix4(m)); shop.geo('chrome', spin(cyl(.0095, .016, 6)).applyMatrix4(m));
  }
  // valve
  shop.geo('capBlack', cyl(.003, .03, 6).applyMatrix4(new THREE.Matrix4().makeTranslation(.074, mm(R - 24), 0)));
  return shop.build(M);
}

export function buildBrake(M, build, front) {
  const still = new Shop(), turnS = new Shop(), kind = build.parts.brake, big = kind === 'bbk6', four = kind === 'bbk4';
  const Rd = front ? (big ? 165 : 150) : 130, x = 26, th = front ? 25 : 10;
  turnS.geo('disc', turn([[x + 2, 74], [x, 78], [x, Rd - 1], [x - 1, Rd], [x - th + 1, Rd], [x - th, Rd - 1], [x - th, 78]], 48));
  turnS.geo(front && (big || four) ? 'capBlack' : 'discHat', turn([[x - 4, 80], [x + 20, 78], [x + 25, 72], [x + 25, 32]], 32));
  if (front && (big || four)) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, w = rbox(.0008, mm(Rd - 88), .003, .0003, 1); w.applyMatrix4(new THREE.Matrix4().makeRotationX(a).multiply(place(V(mm(x + .1), mm((Rd + 82) / 2), 0), .5, 0, 0))); turnS.geo('capBlack', w); }
  // caliper: an arc block over the disc edge
  const piston = front && (big || four), span = !front ? .62 : big ? 1.3 : four ? 1.05 : .82, r0 = Rd - (piston ? 58 : 50), r1 = Rd + 14, n = 12, arc = [];
  for (let i = 0; i <= n; i++) { const a = -span / 2 + span * i / n; arc.push([mm(r1) * Math.cos(a), mm(r1) * Math.sin(a)]); }
  for (let i = n; i >= 0; i--) { const a = (-span / 2 + span * i / n) * .92; arc.push([mm(r0) * Math.cos(a), mm(r0) * Math.sin(a)]); }
  const depth = piston ? .112 : front ? .092 : .07, at = front ? Math.PI - .10 : .12;   // radians from straight back
  const m = new THREE.Matrix4().makeTranslation(mm(x - th / 2) - depth / 2 + (piston ? .006 : -.006), 0, 0).multiply(new THREE.Matrix4().makeRotationX(at)).multiply(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(1, 0, 0)));
  const colour = front || big || four ? 'caliper' : 'caliperRaw';
  still.geo(colour, slab(arc, depth, .006).applyMatrix4(m));
  if (piston) for (let i = 0; i < (big ? 3 : 2); i++) { const a = at + (i - (big ? 1 : .5)) * .36, rr = mm((r0 + r1) / 2 - 4); still.geo(colour, spin(cyl(.021, .008, 20)).applyMatrix4(new THREE.Matrix4().makeTranslation(mm(x - th / 2) + depth / 2 + .008, -Math.sin(a) * rr, Math.cos(a) * rr))); }
  // upright and damper foot, enough to fill the space behind the spokes
  still.geo('castBlack', spin(cyl(.052, .06, 18)).applyMatrix4(new THREE.Matrix4().makeTranslation(-.03, 0, 0)));
  still.geo('castBlack', rbox(.045, .20, .05, .012).applyMatrix4(new THREE.Matrix4().makeTranslation(-.055, .02, 0)));
  return { still: still.build(M), turn: turnS.build(M) };
}
