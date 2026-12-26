// Engine bay: transverse K20A with its red cam cover, and the parts you can change on it.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Shop } from './surface.js';
import { at as U, EDGE } from './body.js';
import { D, V, add, facing, place, rbox, cyl, ring, lathe, tube, slab, rounded, loft } from './kit.js';

const at = (x, y, z, rx = 0, ry = 0, rz = 0) => place(D(x, y, z), rx, ry, rz);
const ENG = [-212, 60];                                                    // cam cover centre: x (rearward), y (right)
const WALL = 200;                                                          // firewall

export function buildBay(M, atlas, build) {
  const s = new Shop(), P = build.parts, G = (m, g, x, both) => add(s, m, g, x, both), [ex, ey] = ENG;
  // tub: inner wings, strut towers, firewall, slam panel
  // the gutter follows the bonnet shut line all the way round
  const rim = (u0, u1, n, inX, inY, low) => { const S = []; for (let i = 0; i <= n; i++) { const e = EDGE(u0 + (u1 - u0) * i / n), a = EDGE(Math.max(0, u0 + (u1 - u0) * i / n - 6)), b = EDGE(u0 + (u1 - u0) * i / n + 6); let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx = nx / l; ny = ny / l; const P = (d, dz) => D(e[0] + nx * d, Math.max(0, e[1] + ny * d), e[2] + dz); S.push([P(5, -7), P(22, -16), P(inX, -20), P(inX + 8, -46), P(inX + 10, low)]); } return S; };
  G('bayWhite', loft(rim(U.f(600), U.s(236), 40, 92, 0, -470), { closed: false }), undefined, true);
  G('black', loft(rim(0, U.f(600), 24, 96, 0, -60), { closed: false }), undefined, true);
  G('bayWhite', cyl(.112, .16, 32, .128), at(28, 520, 742), true); G('castBlack', cyl(.060, .016, 28), at(28, 520, 828), true); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .3; G('steel', cyl(.007, .016, 6), at(28 + 78 * Math.cos(a), 520 + 78 * Math.sin(a), 829), true); } G('steel', cyl(.011, .03, 10), at(28, 520, 842), true);
  s.geo('bayWhite', rbox(1.24, .42, .012, .004, 1), at(WALL, 0, 670)); s.geo('castBlack', rbox(.90, .30, .03, .02, 2), at(WALL - 16, 0, 730));
  s.geo('castBlack', rbox(1.0, .030, .10, .012, 2), at(-782, 0, 678)); s.geo('chrome', rbox(.07, .012, .05, .004, 1), at(-790, 0, 700));
  s.geo('liner', rbox(1.18, .01, 1.00, .002, 1), at(-300, 0, 300));
  // radiator, fans
  s.geo('castBlack', rbox(.78, .36, .05, .012, 2), at(-700, 0, 500)); s.geo('alu', rbox(.80, .058, .064, .008, 2), at(-690, 0, 700)); s.geo('yellow', cyl(.022, .016, 24), at(-690, -170, 736)); s.geo('steel', cyl(.026, .010, 24), at(-690, -170, 730));
  for (const y of [-190, 190]) { s.geo('black', new THREE.TorusGeometry(.150, .012, 8, 32), at(-662, y, 505)); for (let i = 0; i < 7; i++) s.geo('black', rbox(.035, .14, .004, .002, 1), at(-662, y, 505).multiply(new THREE.Matrix4().makeRotationZ(i / 7 * Math.PI * 2)).multiply(place(V(0, .080, 0), 0, .45, 0))); }

  // engine: block, head, cover
  s.geo('castAlu', rbox(.46, .30, .30, .03, 2), at(ex + 10, ey, 500)); s.geo('castAlu', rbox(.47, .13, .30, .02, 2), at(ex, ey, 700)); s.geo('castAlu', rbox(.07, .42, .32, .02, 2), at(ex, ey + 262, 610));
  // red head cover carrying a ribbed silver plate, and the silver cover over the intake runners
  { const S = []; for (const [z, w, d] of [[762, .47, .265], [800, .47, .262], [816, .455, .245], [823, .43, .215]]) { const r = rounded([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], .028, 4); S.push(r.map(p => V(p[0] + ey / 1000, z / 1000, p[1] + ex / 1000))); }
    s.geo('camRed', loft(S.reverse(), { closed: true, soft: true, caps: true })); s.geo('camRed', rbox(.055, .20, .27, .018, 2), at(ex, ey + 236, 720));
    s.geo('castSilver', rbox(.405, .014, .112, .006, 2), at(ex + 34, ey - 4, 829)); for (let i = -2; i <= 2; i++) s.geo('castSilver', rbox(.40, .006, .006, .002, 1), at(ex + 34 + i * 18, ey - 4, 838));
    for (const [x, y] of [[ex - 6, ey - 176], [ex - 6, ey + 170], [ex + 74, ey - 176], [ex + 74, ey + 170]]) s.geo('steel', cyl(.0065, .010, 10), at(x, y, 840));
    s.geo('capBlack', cyl(.027, .024, 24), at(ex - 58, ey - 78, 836)); s.geo('capBlack', rbox(.044, .010, .008, .003, 1), at(ex - 58, ey - 78, 850)); s.geo('yellow', ring(.013, .004, 20, 8), at(ex + 118, ey - 226, 806));
    const T = [[ex - 104, 822], [ex - 150, 828], [ex - 212, 806], [ex - 262, 764], [ex - 272, 738]], sec = [-.215, -.205, -.10, 0, .10, .205, .215].map((q, i) => T.map(([x, z], k) => D(x, ey + q * 1000 * (1 - .06 * (k / 4)), z - (i === 0 || i === 6 ? 16 : 0))));
    s.geo('castSilver', loft(sec, { closed: false, soft: true }));
    for (const q of [-1, 0, 1]) for (const e of [-.010, 0]) s.geo('steel', rbox(.36, .0035, .004, .0012, 1), at(ex - 176 - (q + 1) * 26 - (e ? 9 : 0), ey, 822 - (q + 1) * 12 - (e ? 4 : 0), -.42));
    s.geo('decal', atlas.card('cover', .185, .058).rotateX(-Math.PI / 2 + .12), at(ex - 138, ey - 40, 833, 0, Math.PI, 0)); }
  // gearbox under the airbox, VTEC solenoid
  s.geo('castAlu', loft([[0, .150], [.10, .145], [.20, .115], [.27, .09]].map(([d, r]) => Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2; return V(ey / 1000 - .23 - d, .50 + Math.cos(a) * r, ex / 1000 + .02 + Math.sin(a) * r * 1.1); })), { closed: true, soft: true, caps: true }));
  s.geo('steel', cyl(.018, .07, 16), at(ex + 90, ey - 262, 760, 0, 0, Math.PI / 2)); s.geo('castBlack', cyl(.020, .05, 16), at(ex + 90, ey - 300, 760, 0, 0, Math.PI / 2));
  // intake manifold toward the radiator
  const cai = P.intake === 'cai';
  for (let i = 0; i < 4; i++) { const y = ey - 150 + i * 96; s.geo('castSilver', tube([D(ex - 130, y, 742), D(ex - 210, y, 764), D(ex - 288, y, 746), D(ex - 330, y, 690)], .0265, 18, 14)); s.geo('castSilver', ring(.030, .006, 24, 8), at(ex - 276, y, 750, -.5)); }
  s.geo('castSilver', new THREE.CapsuleGeometry(.056, .34, 6, 24).rotateZ(Math.PI / 2), at(ex - 334, ey - 5, 668)); s.geo('castBlack', cyl(.040, .07, 24), at(ex - 334, ey - 252, 668, 0, 0, Math.PI / 2));
  const tb = D(ex - 334, ey - 290, 668), boost = P.boost;
  // battery, coolant, washer, brake master (driver's side), fuse box
  s.geo('castBlack', rbox(.175, .155, .23, .012, 2), at(-560, -480, 640)); s.geo('batteryTop', rbox(.178, .018, .232, .006, 1), at(-560, -480, 726)); for (const x of [-640, -480]) { s.geo('steel', cyl(.010, .020, 12), at(x, -440, 742)); s.geo(x < -600 ? 'red' : 'capBlack', rbox(.05, .02, .05, .006, 1), at(x, -440, 750)); }
  s.geo('fluid', rbox(.11, .13, .07, .02, 3), at(-622, -250, 650)); s.geo('capBlack', cyl(.020, .020, 18), at(-622, -250, 724)); s.geo('capBlue', cyl(.034, .016, 24), at(-640, 455, 738)); s.geo('capBlue', rbox(.03, .010, .012, .004, 1), at(-640, 455, 748)); s.geo('fluid', cyl(.020, .10, 18), at(-640, 455, 690));
  s.geo('fluid', rbox(.06, .055, .12, .014, 3), at(84, 330, 842)); s.geo('capBlack', cyl(.024, .016, 18), at(60, 330, 876)); s.geo('steel', cyl(.021, .15, 18), at(84, 330, 802, Math.PI / 2)); s.geo('castBlack', cyl(.112, .05, 32), at(WALL - 40, 330, 790, Math.PI / 2));
  s.geo('castBlack', rbox(.13, .09, .24, .012, 2), at(-350, 500, 742)); s.geo('decal', atlas.card('ebrake', .03, .03).rotateX(-Math.PI / 2), at(-350, 500, 788));
  s.geo('castAlu', rbox(.09, .09, .10, .012, 2), at(-180, 455, 690)); for (let i = 0; i < 5; i++) s.geo('steel', tube([D(-200 + i * 14, 455, 735), D(-190 + i * 16, 440, 770 + i * 4), D(-60 + i * 12, 390, 768 + i * 6), D(90, 360 + i * 8, 740)], .0032, 16, 6));
  // strut bar: every Euro R left the factory with one, the upgrade is a thicker aluminium tube on blue towers
  if (P.brace !== 'alu') {
    for (const f of [-1, 1]) s.geo('castBlack', slab(rounded([[-.075, -.06], [.075, -.06], [.06, .07], [-.06, .07]], .025), .005, .0012, [Array.from({ length: 16 }, (_, i) => { const a = -i / 16 * Math.PI * 2; return [Math.cos(a) * .044, Math.sin(a) * .044]; })]).rotateX(-Math.PI / 2), at(28, f * 520, 836));
    s.geo('castBlack', tube([D(28, -470, 846), D(40, -400, 866), D(48, -200, 878), D(48, 200, 878), D(40, 400, 866), D(28, 470, 846)], .0115, 44, 12));
  } else {
    for (const f of [-1, 1]) { s.geo('blue', slab(rounded([[-.10, -.075], [.10, -.075], [.085, .085], [-.085, .085]], .03), .006, .0015, [Array.from({ length: 20 }, (_, i) => { const a = -i / 20 * Math.PI * 2; return [Math.cos(a) * .046, Math.sin(a) * .046]; })]).rotateX(-Math.PI / 2), at(28, f * 520, 836)); s.geo('steel', cyl(.010, .05, 12), at(28, f * 428, 858, Math.PI / 2)); s.geo('blue', rbox(.030, .05, .05, .008, 2), at(28, f * 432, 858)); }
    s.geo('alu', tube([D(28, -420, 868), D(48, -200, 884), D(48, 200, 884), D(28, 420, 868)], .0165, 40, 14));
  }
  // front pulleys and belt
  for (const [x, z, r] of [[ex - 60, 640, .040], [ex + 60, 560, .058], [ex - 90, 520, .035]]) s.geo('steel', cyl(r, .02, 28), at(x, ey + 312, z, 0, 0, Math.PI / 2));
  // hoses
  s.geo('rubber', tube([D(-680, -330, 690), D(-600, -330, 700), D(-460, -290, 720), D(ex - 60, ey - 262, 730)], .021, 28, 12)); s.geo('rubber', tube([D(WALL, 250, 760), D(110, 230, 800), D(20, 190, 786), D(ex + 120, ey + 130, 746)], .011, 28, 10)); s.geo('rubber', tube([D(WALL, -100, 780), D(120, -90, 806), D(20, -60, 790), D(ex + 125, ey - 40, 750)], .013, 28, 10)); s.geo('rubber', tube([D(ex - 40, ey - 262, 780), D(ex + 20, ey - 330, 800), D(60, ey - 330, 780), D(WALL, -250, 740)], .010, 28, 8));

  // ── intake: ribbed hose from the throttle back to the air box beside the head
  const box = D(-190, -400, 752);
  if (!cai) {
    s.geo('castBlack', rbox(.20, .15, .27, .025, 3), at(-170, -372, 700)); s.geo('castBlack', rbox(.205, .060, .275, .022, 3), at(-170, -372, 800)); for (let i = -4; i <= 4; i++) s.geo('castBlack', rbox(.17, .008, .010, .003, 1), at(-170 + i * 26, -372, 832));
    if (P.intake === 'panel') s.geo('red', rbox(.208, .012, .278, .004, 1), at(-170, -372, 767));
    if (boost === 'none') { const c = new THREE.CatmullRomCurve3([D(-300, -372, 800), D(-400, -368, 796), D(-500, -330, 752), D(ex - 334, -270, 690), tb], false, 'centripetal'); s.geo('rubber', new THREE.TubeGeometry(c, 40, .036, 18)); for (let i = 1; i < 15; i++) { const t = .06 + i * .052, p = c.getPoint(t), q = c.getTangent(t); s.geo('rubber', ring(.0375, .0045, 24, 6).applyMatrix4(facing(p, q))); } }
  }
  if (cai) {
    const p = boost === 'none' ? [tb, D(ex - 340, ey - 370, 706), D(-560, -340, 742), D(-640, -430, 690), D(-700, -540, 560)] : [D(ex + 150, -240, 800), D(-60, -330, 806), D(-300, -372, 780), D(-520, -350, 742), D(-690, -530, 560)];
    s.geo('carbonPlain', tube(p, .036, 44, 18)); s.geo('red', ring(.037, .006, 28, 8), at(-610, -386, 718, .9, .5)); s.geo('red', lathe([[.036, .09], [.062, .02], [.066, -.05], [.052, -.075], [0, -.075]], 28), at(-704, -548, 530, .3));
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; s.geo('capBlack', rbox(.004, .10, .004, .001, 1), at(-704, -548, 530, .3).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(place(V(.0655, -.010, 0)))); }
  }
  // ── exhaust side, against the firewall ──
  if (boost !== 'turbo') {
    const race = P.header !== 'oem', mat = race ? 'pipe' : 'steel'; for (let i = 0; i < 4; i++) { const y = ey - 150 + i * 96; s.geo(mat, tube([D(ex + 130, y, 716), D(ex + 185, y, 716), D(ex + 214, y * .8, 660), D(ex + 205, y * .45, 560), D(ex + 190, P.header === 'h41' ? ey * .3 : y * .25, 430)], race ? .0225 : .019, 26, 12)); }
    s.geo('steel', rbox(.44, .060, .010, .004, 1), at(ex + 134, ey, 716)); if (!race) s.geo('steel', rbox(.36, .16, .012, .03, 2), at(ex + 226, ey - 5, 680, -.12));
  } else {
    s.geo('castIron', rbox(.42, .06, .06, .02, 2), at(ex + 158, ey, 716)); const c = D(ex + 236, ey + 40, 742);
    const vol = (r, w) => { const g = new THREE.TorusGeometry(r * .66, r * .36, 16, 36); g.scale(1, 1, w); return g.rotateY(Math.PI / 2); };
    s.geo('castIron', vol(.088, .9), place(c.clone().add(V(.05, 0, 0)))); s.geo('alu', vol(.082, .8), place(c.clone().add(V(-.07, 0, 0)))); s.geo('castAlu', cyl(.040, .10, 24), place(c, 0, 0, Math.PI / 2)); s.geo('alu', cyl(.034, .06, 24), place(c.clone().add(V(-.12, 0, 0)), 0, 0, Math.PI / 2));
    s.geo('pipe', tube([c.clone().add(V(-.07, .06, .03)), D(ex + 210, -170, 846), D(-60, -240, 862), D(-420, -270, 812), D(-640, -400, 560), D(-760, -380, 360)], .029, 60, 16));
    if (!cai) s.geo('rubber', tube([c.clone().add(V(-.14, 0, 0)), D(ex + 200, -200, 780), D(-150, -330, 800), box.clone().add(V(.08, .06, .04))], .036, 40, 16));
  }
  if (boost !== 'none') {                                                  // front-mount intercooler and its pipe to the throttle
    s.geo('alu', rbox(.62, .15, .065, .006, 1), at(-790, 0, 356)); for (let i = -4; i <= 4; i++) s.geo('castAlu', rbox(.60, .003, .067, .001, 1), at(-790, 0, 356 + i * 15)); for (const y of [-350, 350]) s.geo('castAlu', rbox(.085, .15, .07, .025, 3), at(-790, y, 356));
    s.geo('pipe', tube([D(-780, 380, 370), D(-740, 430, 560), D(-640, 390, 742), D(-624, 40, 768), D(-600, -230, 742), D(ex - 340, ey - 330, 690), tb], .029, 60, 16)); s.geo('blue', ring(.031, .006, 24, 8), at(-624, 40, 768, 0, Math.PI / 2 - .04));
  }
  if (boost === 'sc') {                                                    // centrifugal head on the belt side, with its own drive
    const c = D(ex - 120, ey + 340, 742); const vol = new THREE.TorusGeometry(.066, .036, 16, 36).rotateY(Math.PI / 2);
    s.geo('alu', vol, place(c)); s.geo('castAlu', cyl(.056, .07, 28), place(c.clone().add(V(.04, 0, 0)), 0, 0, Math.PI / 2)); s.geo('steel', cyl(.036, .026, 28), place(c.clone().add(V(-.055, 0, 0)), 0, 0, Math.PI / 2));
    s.geo('pipe', tube([c.clone().add(V(0, -.09, -.02)), D(-440, 430, 600), D(-660, 430, 480), D(-780, 385, 340)], .029, 40, 16)); s.geo('rubber', tube([c.clone().add(V(.07, 0, 0)), D(-330, 440, 800), D(ex + 170, 300, 850), D(ex + 170, -120, 850), D(-170, -300, 830)], .034, 50, 16));
  }
  return s.build(M);
}

// What sits under the car: seen in the X-ray view and from low cameras
export function buildUnder(M, build) {
  const s = new Shop(), P = build.parts, T = (m, p, r, n = 50) => s.geo(m, tube(p.map(q => D(...q)), r / 1000, n, 12)), race = P.exhaust === 'ti70', mat = race ? 'burnt2' : P.exhaust === 'cat60' ? 'pipe' : 'steel', r = race ? 35 : P.exhaust === 'cat60' ? 30 : 27;
  s.geo('castAlu', rbox(.46, .16, .32, .03, 2), at(-140, 60, 300)); s.geo('castAlu', rbox(.30, .24, .28, .05, 3), at(-120, -300, 380)); s.geo('castBlack', cyl(.145, .035, 36), at(-130, -168, 440, 0, 0, Math.PI / 2)); s.geo(P.clutch === 'oem' ? 'castIron' : P.clutch === 'sport' ? 'red' : 'gold', cyl(.120, .03, 36), at(-130, -198, 440, 0, 0, Math.PI / 2));
  s.geo(P.lsd === 'oem' ? 'castIron' : 'gold', cyl(.075, .11, 28), at(0, -225, 330, 0, 0, Math.PI / 2));
  for (const [a, b] of [[-280, -640], [-170, 640]]) { T('steel', [[0, a, 330], [0, (a + b) / 2, 322], [0, b, 313]], 14, 8); for (const y of [a + Math.sign(b) * 40, b - Math.sign(b) * 40]) s.geo('rubber', cyl(.044, .09, 20, .030), at(0, y, 322, 0, 0, Math.PI / 2)); }
  T(mat, [[60, 20, 400], [130, 10, 250], [320, 0, 215], [700, 0, 215], [1300, 0, 215], [2000, 0, 220], [2350, 30, 235]], r, 60);
  if (!race) s.geo(mat, new THREE.CapsuleGeometry(.062, .18, 6, 20).rotateX(Math.PI / 2).scale(1.25, .8, 1), at(520, 0, 215)); s.geo(mat, new THREE.CapsuleGeometry(race ? .042 : .055, .28, 6, 20).rotateX(Math.PI / 2), at(1250, 0, 218));
  for (const f of [-1, 1]) { T(mat, [[2350, 30, 235], [2600, f * 120, 262], [2950, f * 380, 276], [3180, f * 520, 292]], r * .86, 36); const can = new THREE.CapsuleGeometry(race ? .062 : .092, .24, 6, 24).rotateX(Math.PI / 2); if (!race) can.scale(1.1, .78, 1); s.geo(mat, can, at(3300, f * 535, 300)); T(mat, [[3420, f * 540, 306], [3560, f * 548, P.rearlip === 'kit' ? 345 : 294]], r * .86, 6); }
  s.geo('castBlack', rbox(.86, .05, .32, .02, 2), at(90, 0, 232)); s.geo('castBlack', rbox(.80, .05, .30, .02, 2), at(2690, 0, 262)); s.geo('castBlack', rbox(.98, .20, .46, .05, 3), at(2180, 0, 330));
  // springs, dampers, arms, anti-roll bars
  const coil = P.susp === 'coil', low = P.susp === 'spring', sm = coil ? 'gold' : low ? 'blue' : 'castBlack';
  for (const [x, top, y] of [[28, 800, 520], [2690, 770, 520]]) for (const f of [-1, 1]) {
    const h = top - 420, turns = 6, pts = []; for (let i = 0; i <= turns * 12; i++) { const t = i / (turns * 12), a = t * turns * Math.PI * 2; pts.push([x + Math.cos(a) * 56, f * (y + 30 * (1 - t)) + Math.sin(a) * 56, 430 + h * t]); } T(sm, pts, 6.5, turns * 14);
    T(coil ? 'steel' : 'castBlack', [[x, f * (y + 60), 300], [x, f * (y + 45), 380], [x, f * (y + 30), 480]], 24, 6); T('steel', [[x, f * (y + 30), 480], [x, f * y, top]], 9, 4);
    T('castBlack', [[x - 120, f * 330, 250], [x, f * 660, 235], [x + 150, f * 340, 250]], 15, 20); T('castBlack', [[x - 80, f * 470, 610], [x, f * 650, 590], [x + 90, f * 470, 610]], 11, 20);
  }
  const bar = (x, on) => T(on ? 'red' : 'castBlack', [[x - 170, -560, 300], [x + 40, -540, 262], [x + 60, -470, 250], [x + 60, 0, 250], [x + 60, 470, 250], [x + 40, 540, 262], [x - 170, 560, 300]], on ? 13 : 9, 60); bar(130, P.arb === 'both'); bar(2790, P.arb !== 'oem');
  return s.build(M);
}
