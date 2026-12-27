// Parts you can bolt on: bumper kits, lips, skirts, wings, bonnet vents, exhaust tips.
import * as THREE from '../../vendor/three/three.module.min.js';
import { at, EDGE, FOG, hermite, shut } from './body.js';
import { SILL } from './shape.js';
import { surf } from './details.js';
import { gridMesh, split, walls, shifted, outline, Mesh, ST } from './surface.js';
import { D, V, add, facing, place, rbox, cyl, ball, lathe, slab, rounded, loft, tube } from './kit.js';

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// strip lofted along the bottom of the bodywork. sec(t) gives [out, up] pairs in mm from the anchor
function apron(shop, mat, probe, u0, u1, z, sec, n = 40) {
  const S = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = surf(probe, u0 + (u1 - u0) * t, z), o = V(q.n.x, 0, q.n.z).normalize();
    S.push(sec(t).map(([a, b]) => q.p.clone().addScaledVector(o, a / 1000).add(V(0, b / 1000, 0))));
  }
  const g = loft(S, { closed: true, caps: true }); add(shop, mat, g, undefined, true);
}

// Panel through a table of measured points, cols[c][r] = [x, y, z]. Rows are joined with smooth
// curves along the car; `round` softens the join between rows. uv carries the column number and z.
function panel(cols, { n = 8, m = 5, round = .5 } = {}) {
  const C = cols.length, R = cols[0].length, t = [0];
  for (let c = 1; c < C; c++) { let d = 0; for (let r = 0; r < R; r++) d += Math.hypot(...cols[c][r].map((v, k) => v - cols[c - 1][r][k])); t.push(t[c - 1] + d / R); }
  const along = Array.from({ length: R }, (_, r) => [0, 1, 2].map(k => hermite(t, cols.map(c => c[r][k])))), us = [];
  for (let c = 1; c < C; c++) for (let i = 0; i < n; i++) us.push(t[c - 1] + (t[c] - t[c - 1]) * i / n); us.push(t[C - 1]);
  const pts = us.map(u => {
    const p = along.map(f => f.map(g => g(u))), v = [0]; for (let r = 1; r < R; r++) v.push(v[r - 1] + Math.hypot(...p[r].map((q, k) => q - p[r - 1][k])));
    const f = [0, 1, 2].map(k => hermite(v, p.map(q => q[k]))), o = [];
    for (let r = 1; r < R; r++) for (let j = 0; j < m; j++) { const a = j / m, w = v[r - 1] + (v[r] - v[r - 1]) * a; o.push([0, 1, 2].map(k => lerp(lerp(p[r - 1][k], p[r][k], a), f[k](w), round))); }
    o.push(p[R - 1]); return o;
  });
  const col = u => { let c = 1; while (c < C - 1 && u > t[c]) c++; return c - 1 + (u - t[c - 1]) / (t[c] - t[c - 1]); };
  return { pts, us, mesh: gridMesh(pts, { s: us.map(u => col(u) * 100), t: (i, j, p) => p[2] }) };
}
// strip from a curve back to another one, both arrays of [x, y, z]
const ruled = (A, B, flip) => gridMesh(A.map((a, i) => [a, B[i]]), { flip });

// oval fog lamp: faceted bowl, bulb behind its cap, clear domed glass. m faces outwards, a and b are the half axes in metres
function fogLamp(shop, m, a, b, tilt) {
  const X = new THREE.Matrix4().makeRotationX(Math.PI / 2), put = (mat, g, z = 0) => add(shop, mat, g, place(V(0, 0, z), 0, 0, tilt).premultiply(m), true);
  const bowl = lathe([[.10, -.030], [.30, -.0285], [.52, -.024], [.74, -.016], [.93, -.005], [1, -.001]], 36).applyMatrix4(X); bowl.scale(a, b, -1); bowl.computeVertexNormals(); put('reflector', bowl);
  const lens = new THREE.SphereGeometry(1, 30, 9, 0, Math.PI * 2, 0, Math.PI / 2).applyMatrix4(X); lens.scale(a, b, .009); put('fogLens', lens);
  put('highBulb', ball(b * .2, 12, 8), -.020); put('chrome', ball(b * .27, 14, 8).scale(1, 1, .5), -.012);
}
// standard bumper: the lamp in its scoop and three slats beyond it
function stockFog(shop, probe) {
  const q = surf(probe, at.f(FOG.y), FOG.z, -9); fogLamp(shop, facing(q.p, q.n.clone().add(V(.02, .02, -.12))), FOG.a / 1000 - .0005, FOG.b / 1000 - .0005, -FOG.tilt);
  for (const [y, z] of [[613, 452], [617, 428], [615, 404]]) { const e = surf(probe, at.f(y), z, -21); add(shop, 'gloss', rbox(.080, .0125, .020, .003, 1), place(V(0, 0, 0), -.42, 0, -FOG.tilt).premultiply(facing(e.p, e.n)), true); }
}

// ── front half-bumper, measured off the photographs. Columns run from the wheel arch to the middle,
// rows from the join under the lamps to the bottom edge.
const FRONT = [
  [[-398, 869, 480], [-408, 872, 440], [-425, 866, 350], [-440, 872, 285], [-455, 890, 220], [-448, 882, 188]],
  [[-520, 831, 485], [-530, 852, 444], [-560, 848, 345], [-575, 842, 285], [-580, 830, 225], [-560, 803, 173]],
  [[-650, 789, 486], [-665, 815, 446], [-700, 818, 345], [-712, 800, 285], [-712, 770, 228], [-690, 725, 166]],
  [[-745, 730, 481], [-765, 765, 447], [-803, 787, 344], [-822, 752, 279], [-815, 722, 231], [-775, 700, 172]],
  [[-800, 676, 478], [-823, 694, 446], [-814, 700, 352], [-818, 676, 300], [-835, 665, 250], [-818, 645, 182]],
  [[-846, 605, 476], [-868, 610, 444], [-826, 602, 345], [-822, 592, 303], [-866, 585, 250], [-856, 578, 195]],
  [[-889, 500, 473], [-905, 505, 440], [-862, 500, 345], [-834, 500, 298], [-884, 500, 246], [-893, 490, 201]],
  [[-917, 430, 408], [-925, 428, 380], [-925, 425, 335], [-905, 425, 290], [-912, 428, 243], [-918, 420, 204]],
  [[-905, 335, 308], [-925, 335, 295], [-940, 330, 283], [-945, 328, 268], [-950, 325, 245], [-945, 320, 212]],
  [[-846, 184, 274], [-900, 188, 270], [-945, 190, 266], [-968, 192, 260], [-978, 194, 245], [-968, 194, 218]],
  [[-841, 0, 262], [-905, 0, 262], [-960, 0, 262], [-995, 0, 258], [-1008, 0, 244], [-998, 0, 222]],
];
function frontKit(shop) {
  // top edge sits on the bumper it bolts to
  const cols = FRONT.map(c => c.map(p => p.slice())), P = panel(cols, { n: 9, m: 5, round: .62 });
  let m = P.mesh; const last = P.pts[0].length - 1, cut = f => { const r = split(m, f); m = r.b; return r; };
  // slit under the fog panel
  const slit = outline([[619, 262], [561, 253], [503, 246], [452, 241], [415, 204], [467, 205], [527, 211], [587, 219]], { round: 1, smooth: 1 });
  const s = cut((x, y, z) => (x > -700 ? 1e3 : slit(y, z))); shop.add('black', shifted(s.a, -34)); shop.add('black', walls(s.rim, v => [-v[3] * 34, -v[4] * 34, -v[5] * 34]));
  // groove round the fog panel and the lamp itself
  const g = outline([[716, 437], [635, 441], [553, 439], [474, 435], [452, 352], [440, 288], [514, 301], [622, 319], [674, 363]], { smooth: 2 });
  { const r = shut(m, (x, y, z) => g(y, z), 4, (x, y) => Math.max(x + 700, 400 - y)); m = r.body; shop.add('gap', shifted(r.gap, -3)); }
  const fogAt = [612, 384], c = Math.cos(-.16), sn = Math.sin(-.16), oval = (y, z) => { const a = y - fogAt[0], b = z - fogAt[1], p = a * c + b * sn, q = b * c - a * sn; return (Math.hypot(p / 42, q / 26) - 1) * 26; };
  const fg = cut((x, y, z) => (x > -700 ? 1e3 : oval(y, z))); shop.add('paint', walls(fg.rim, () => [16, -4, 0]));
  fogLamp(shop, facing(D(-799, 612, 384), V(.16, .10, -1)), .042, .026, .16);
  for (const [x, y, z] of [[-893, 482, 408], [-846, 470, 322]]) add(shop, 'steel', cyl(.0048, .003, 10), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(D(x - 9, y, z)), true);
  // scoop running inboard from the lamp
  shop.add('paint', m);
  // underside, arch return and the intake behind the lip
  const bottom = P.pts.map(r => r[last]), top = P.pts.map(r => r[0]);
  shop.add('black', ruled(bottom, bottom.map(p => [p[0] + 70, p[1] * .93, p[2] + 6]))); shop.add('paint', ruled(P.pts[0], P.pts[0].map(p => [p[0] + 6, p[1] - 40, p[2]]), false));
  shop.add('paint', ruled(top.map(p => [p[0] + 26, p[1] * .985, p[2] + 1]), top));
  const k = P.us.findIndex((u, i) => P.pts[i][0][1] < 452), lipTop = top.slice(k), grille = [];
  for (let i = 0; i <= 14; i++) { const y = 462 * i / 14, x = -878 + 60 * (y / 460) ** 2, zb = 252 + 170 * Math.max(0, (y - 180) / 280) ** 1.6; grille.push([[x, y, zb], [x - 4, y, 440]]); }
  shop.add('honeycomb', gridMesh(grille)); shop.add('black', ruled(lipTop.map(p => [p[0] + 90, p[1], p[2] + 3]), lipTop));
}

// ── rear half-bumper with the cut-out that shows the pipes
const REAR = [
  [[3013, 835, 500], [3020, 850, 458], [3040, 835, 330], [3053, 815, 209]],
  [[3204, 785, 500], [3160, 818, 456], [3170, 785, 330], [3188, 749, 212]],
  [[3300, 758, 500], [3300, 785, 454], [3300, 742, 330], [3316, 697, 212]],
  [[3393, 733, 500], [3410, 752, 452], [3405, 700, 330], [3421, 645, 212]],
  [[3473, 701, 500], [3492, 728, 450], [3470, 655, 330], [3469, 592, 212]],
  [[3534, 645, 500], [3556, 672, 448], [3528, 596, 330], [3510, 520, 214]],
  [[3580, 563, 500], [3604, 585, 446], [3572, 508, 330], [3545, 440, 216]],
  [[3613, 447, 500], [3640, 455, 445], [3600, 410, 330], [3570, 340, 218]],
  [[3643, 309, 500], [3668, 310, 445], [3622, 290, 330], [3588, 240, 220]],
  [[3657, 150, 500], [3680, 155, 445], [3632, 145, 330], [3596, 120, 220]],
  [[3662, 0, 500], [3683, 0, 445], [3636, 0, 330], [3600, 0, 220]],
];
function rearKit(shop, probe, mat = 'paint') {
  const P = panel(REAR.map(c => [probe(c[0][1] > 745 ? at.s(c[0][0]) : at.r(c[0][1]), 500).p, ...c.slice(1)]),   // top row on the bumper it bolts to
    { n: 9, m: 6, round: .6 }), last = P.pts[0].length - 1, m = flipMesh(P.mesh);
  const hole = outline([[626, 150], [618, 260], [612, 330], [596, 392], [560, 414], [470, 420], [-300, 424], [-300, 150]], { round: 2 }), r = split(m, (x, y, z) => (x < 3380 ? 1e3 : hole(y, z)));
  shop.add(mat, r.b); shop.add(mat, walls(r.rim, () => [-34, 0, 6]));
  const bottom = P.pts.map(q => q[last]).filter(p => p[1] > 618); shop.add('black', ruled(bottom, bottom.map(p => [p[0] - 20, p[1] - 70, p[2] + 5]))); shop.add('paint', ruled(P.pts[0].map(p => [p[0] - 6, p[1] - 40, p[2]]), P.pts[0]));
  // black recess, silver bar between the pipes, black diffuser under it
  const face = (y, d) => 3668 - 60 * (y / 560) ** 2 - d, sheet = (z0, z1, d0, d1, y1, mt) => { const g = []; for (let i = 0; i <= 12; i++) { const y = y1 * i / 12; g.push([[face(y, d0), y, z0], [face(y, d1), y, z1]]); } shop.add(mt, gridMesh(g)); };
  sheet(330, 432, 60, 30, 618, 'black');
  const bar = []; for (let i = -16; i <= 16; i++) { const y = 478 * i / 16, e = ease(1, .93, Math.abs(i) / 16), x = face(y, 0); bar.push([[-26, 350], [4, 352], [9, 362 - 4 * (1 - e)], [6, 378 - 10 * (1 - e)], [-4, 385 - 14 * (1 - e)], [-26, 385 - 14 * (1 - e)]].map(([a, z]) => D(x + a, y, z))); }
  shop.geo('alu', loft(bar, { closed: true, caps: true }));
  fins(shop, mat === 'carbon' ? 'carbon' : 'black', 470);
}
// ── rear lower half in body colour: a raised line runs right round it, the pipes sit in arches either side of a flush
// middle section with its own reflectors. Heights are listed against the distance from the centre line.
const LINE_Z = hermite([0, 150, 243, 385, 468, 567, 658, 702, 742, 779, 842], [458, 457, 456, 450, 446, 446, 443, 437, 432, 435, 441]);
const HEM_Z = hermite([0, 166, 324, 369, 560, 655, 684, 705, 733, 771, 842], [305, 304, 297, 292, 294, 294, 286, 278, 272, 266, 260]);
function archKit(shop, probe) {
  const u0 = at.s(3013), u1 = at.end, n = 104, pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = u0 + (u1 - u0) * t, lean = Math.max(0, 1 - (u - u0) / 420) ** 2;                  // the front edge follows the wheel arch
    const at0 = (z, out) => { const q = probe(Math.min(u1, u + lean * Math.min(36, (500 - z) * .17)), 500), k = Math.hypot(q.n[0], q.n[1]) || 1; return [q.p[0] + q.n[0] / k * out, i === n ? 0 : q.p[1] + q.n[1] / k * out, z]; };
    const y = probe(u, 500).p[1], mid = ease(655, 540, y), zl = LINE_Z(y), zh = HEM_Z(y);
    const R = [[0, 500], [0, zl + 14], [1.5, zl + 9], [10, zl + 5], [12, zl + 2], [12, zl - 3], [9.5, zl - 7], [9, zl - 10], [lerp(8.5, 2, mid), 408], [lerp(7, -9, mid), 380], [lerp(5, -22, mid), lerp(380, zh, .5)], [lerp(3, -40, mid), zh], [lerp(-6, -52, mid), zh - 3]];
    pts.push(R.map(([o, z]) => at0(z, o)));
  }
  let m = flipMesh(gridMesh(pts)); const cut = f => { const r = split(m, f); m = r.b; return r; };
  const arch = outline([[369, 230], [369, 292], [455, 345], [493, 364], [506, 370], [519, 360], [538, 338], [559, 325], [593, 321], [617, 324], [639, 302], [652, 288], [662, 230]], { round: 2 });
  const hole = cut((x, y, z) => (x < 3380 ? 1e3 : arch(y, z))); shop.add('paint', walls(hole.rim, () => [-48, 0, 5]));
  const strip = outline([[250, 372], [445, 372], [445, 393], [250, 393]], { smooth: 2, round: 3 }), glow = cut((x, y, z) => (x < 3380 ? 1e3 : strip(y, z)));
  shop.add('black', walls(glow.rim, () => [-7, 0, 0])); shop.add('reflex', shifted(glow.a, -5)); shop.add('paint', m);
  const hem = pts.map(r => r[r.length - 1]).filter(p => p[1] < 372 || p[1] > 640), run = f => hem.filter(f); for (const h of [run(p => p[1] > 640), run(p => p[1] < 372)]) shop.add('black', ruled(h, h.map(p => [p[0] - 70, p[1] * .97, p[2] + 6]), true));
  // dark space and the silencer behind the arches
  const back = []; for (let i = 0; i <= 10; i++) { const y = 680 * i / 10, x = 3540 - 110 * (y / 680) ** 2; back.push([[x, y, Math.max(300, HEM_Z(y) + 12)], [x, y, 440]]); } shop.add('black', gridMesh(back));
  { const q = surf(probe, at.r(541), 574, .6); add(shop, 'gloss', cyl(.0115, .004, 22).applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2)), facing(q.p, q.n), true); }
}
function fins(shop, mat, half) {
  const S = []; for (const y of [-half, -half * .5, 0, half * .5, half]) { const k = 40 * (y / 560) ** 2; S.push([[3560, 352], [3652 - k, 352], [3650 - k, 338], [3600 - k, 262], [3400, 206], [3400, 200], [3560, 236]].map(([x, z]) => D(x, y, z))); }
  shop.geo(mat, loft(S, { closed: true, caps: true }));
  for (const y of [90, 250, 400]) add(shop, mat, slab([[-.15, -.012], [.075, .118], [.082, .070], [.040, -.030], [-.15, -.028]], .006), place(D(3556, y, 232), 0, -Math.PI / 2, 0).multiply(new THREE.Matrix4().makeTranslation(0, 0, -.003)), true);
}

// ── side skirt: rides over the sill, flared at the front and kicked up in front of the rear wheel
function sideKit(shop, mat) {
  const X = [404, 425, 470, 560, 800, 1200, 1600, 1950, 2120, 2210, 2262, 2300], cols = X.map(x => {
    const f = ease(520, 404, x), k = ease(2110, 2300, x), top = SILL(Math.min(x, 2150)) - 3 + 100 * k * k, e = x > 2270 ? -4 : 0;
    return [[x, 852 + e + 6 * k, top], [x, 862 + 4 * f + e + 2 * k, top - 9], [x, 872 + 5 * f + e, lerp(top - 34, 285, k * .5)], [x, 870 + 6 * f + e, 240], [x, 857 + 8 * f + e, 205], [x, 824, 195]];
  }), P = panel(cols, { n: 4, m: 4, round: .55 });
  shop.add(mat, flipMesh(P.mesh));
  for (const i of [0, P.pts.length - 1]) { const q = P.pts[i], b = q.map(p => [p[0], 812, p[2]]); shop.add(mat, ruled(q, b, i > 0)); }
}
function flipMesh(m) { const r = new Mesh(); r.p = m.p.slice(); for (let k = 0; k < r.p.length; k += ST) for (let q = 3; q < 6; q++) r.p[k + q] *= -1; for (let i = 0; i < m.i.length; i += 3) r.i.push(m.i[i], m.i[i + 2], m.i[i + 1]); return r; }

export const LIP = {
  oem(shop, probe) { stockFog(shop, probe); },
  kit(shop) { frontKit(shop); },
  carbon(shop, probe) {
    stockFog(shop, probe); const u1 = at.s(-404);
    apron(shop, 'black', probe, 0, u1, 214, () => [[-4, 14], [3, 10], [3, -34], [-30, -34]]);
    apron(shop, 'carbon', probe, 0, u1, 214, t => { const o = 74 - 30 * ease(.25, .75, t) - 14 * ease(.8, 1, t); return [[-60, -32], [o, -32], [o + 3, -36], [o, -41], [-60, -41]]; });
    { const q = surf(probe, at.f(700), 200, 30); add(shop, 'carbon', rbox(.004, .085, .15, .0015, 1), place(q.p.clone().add(V(.012, .02, .05)), 0, -.62, 0), true); }
    { const a = surf(probe, at.f(330), 262, 0).p, b = surf(probe, at.f(330), 182, 58).p; add(shop, 'steel', tube([a, a.clone().lerp(b, .5), b], .0032, 6, 6), undefined, true); }
  },
};
export const SKIRT = {
  oem() {},
  kit(shop) { sideKit(shop, 'paint'); },
  carbon(shop, probe) {
    apron(shop, 'carbon', probe, at.s(404), at.s(2300), 214, t => { const o = 30 + 14 * ease(.86, 1, t); return [[-20, -14], [o, -14], [o + 2, -19], [o, -24], [-20, -24]]; }, 30);
    const q = surf(probe, at.s(2200), 220, 26); add(shop, 'carbon', slab(rounded([[-.09, -.026], [.07, -.026], [.05, .055], [.02, .062]], .012), .004), place(q.p, 0, Math.PI / 2, 0), true);
  },
};
export const REARLIP = {
  oem() {},
  kit(shop, probe) { rearKit(shop, probe); },
  arch(shop, probe) { archKit(shop, probe); },
  carbon(shop, probe) {
    apron(shop, 'carbon', probe, at.s(3050), at.r(620), 240, t => { const o = 26 + 8 * ease(0, .5, t); return [[-20, -14], [o, -14], [o + 2, -19], [o, -25], [-20, -25]]; });
    fins(shop, 'carbon', 460);
  },
};

const foil = (c, t, cam) => { const top = [], bot = []; for (let i = 0; i <= 9; i++) { const x = i / 9, y = 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4), k = -cam * 4 * x * (1 - x); top.push([x * c, y * c + k * c]); bot.push([x * c, -y * c + k * c]); } return [...top, ...bot.reverse().slice(1, -1)]; };
export const WING = {
  oem() {},
  lip(shop, probe, bootAt) {                                              // ducktail that follows the boot edge
    const S = [], n = 30, u0 = at.r(520), u1 = at.end;
    for (let i = 0; i <= n; i++) { const t = i / n, e = EDGE(u0 + (u1 - u0) * t), k = ease(0, .22, t), y = Math.max(0, e[1] - (1 - k) * 4), h = 34 * k + 3, zf = bootAt(e[0] - 92, y); S.push([[-92, zf - e[2] + 1], [-46, (zf - e[2]) * .5 + 6 + h * .42], [-10, h], [12 * k + 4, h + 4], [11 * k + 3, h - 3], [2, -6], [-92, -10]].reverse().map(([x, z]) => D(e[0] + x - 4, y, e[2] + z))); }
    add(shop, 'paint', loft(S, { closed: true, caps: true }), undefined, true);
  },
  edge(shop, probe, bootAt) {                                             // thin lip along the very edge of the lid, running out to nothing at both ends
    const S = [], n = 56, u0 = at.r(541), u1 = at.end;
    for (let i = 0; i <= n; i++) {
      const t = i / n, e = EDGE(u0 + (u1 - u0) * t), y = i === n ? 0 : e[1], k = ease(0, .13, t), g = lerp(9, 56, ease(0, .2, t)), h = lerp(9, 17, ease(.05, .7, t)) * k, lid = x => Math.max(bootAt(e[0] - 3 + Math.min(x, -3), Math.max(0, y - 2)), e[2] - 1) - e[2];
      const zf = lid(-g), up = s => lerp(zf, h, s ** 1.5), P = [[-g, zf + .5], [-g * .62, Math.max(lid(-g * .62) + .5, up(.4))], [-g * .28, Math.max(lid(-g * .28) + .5, up(.74))], [-3, h + .5], [9 * k, h], [13 * k, h - 4 * k], [12 * k, h - 13 * k], [3 * k, h - 18 * k - 1], [-g * .6, zf - 9 * k - 1]];
      S.push(P.reverse().map(([x, z]) => D(e[0] - 3 + x, y, e[2] + z)));
    }
    add(shop, 'paint', loft(S, { closed: true, caps: true }), undefined, true);
  },
  mid(shop) {
    const S = [], n = 24;
    for (let i = 0; i <= n; i++) { const t = i / n, y = 610 * t, drop = 100 * ease(.86, 1, t), c = .165 - .02 * t; S.push(foil(c, .13, .03).map(([x, z]) => D(3458 + x * 1000 + 26 * t * t, y, 1190 - 10 * t * t - drop + z * 1000 + x * 60))); }
    add(shop, 'paint', loft(S, { closed: true, soft: true, caps: true }), undefined, true);
    const P = [[3470, 1070], [3592, 1058], [3586, 1180], [3492, 1180]]; add(shop, 'paint', loft([385, 400, 430, 445].map((y, i) => { const g = i % 3 ? 0 : 5; return P.map(([x, z], k) => D(x + (k === 0 || k === 3 ? g : -g), y, z)); }), { closed: true, caps: true }), undefined, true);
    shop.geo('stopHigh', rbox(.20, .010, .012, .003, 1), place(D(3626, 0, 1192)));
  },
  gt(shop, probe, bootAt) {
    const S = [], c = .27; for (const y of [0, 730]) S.push(foil(c, .11, .055).map(([x, z]) => D(3420 + x * 1000, y, 1372 + z * 1000 + x * 150)));
    add(shop, 'carbon', loft(S, { closed: true, soft: true, caps: true }), undefined, true);
    add(shop, 'carbon', slab(rounded([[-.15, -.085], [.15, -.055], [.15, .085], [-.11, .075]], .02), .005), place(D(3560, 732, 1378), 0, -Math.PI / 2, 0), true);
    // swan necks
    const neck = rounded([[-.055, 0], [.045, 0], [.015, .10], [.010, .22], [.07, .318], [.055, .335], [-.045, .325], [-.075, .2], [-.075, .08]], .02), z = bootAt(3480, 372);
    add(shop, 'alu', slab(neck, .008, .0015), place(D(3480, 372, z - 4), 0, -Math.PI / 2, 0), true); add(shop, 'black', rbox(.05, .008, .14, .003, 1), place(D(3476, 372, z + 2)), true);
  },
};

// pipe ends sit where the bumper leaves room for them: mouth x, distance out, height, and how fat they may be
const PIPES = { oem: [3640, 548, 292, 0], carbon: [3640, 548, 292, 0], kit: [3664, 550, 350, 3], arch: [3622, 504, 309, 1] };
export const TIPS = {
  oem(shop, rear) { tip(shop, rear === 'kit' ? 'pipeBlack' : 'pipe', rear === 'kit' ? 50 : 38, .15, rear); },
  cat60(shop, rear) { tip(shop, rear === 'kit' ? 'pipeBlack' : rear === 'arch' ? 'weld' : 'chrome', rear === 'kit' ? 51 : 46, .18, rear); },   // black through the kit's cut-outs, as on the car it was drawn from
  ti70(shop, rear) { tip(shop, 'burnt', rear === 'kit' ? 53 : 50, .18, rear); },
};
const HEAT = { burnt: ['#2f5fae', '#6b4d9c', '#b08a45', '#b5ab9c', '#aeaaa4'], weld: ['#a5834a', '#c0b28f', '#b5b1aa', '#b2afa9', '#b2afa9'] };
function tip(shop, mat, r, len, rear) {
  const R = r / 1000, [px, py, pz] = PIPES[rear] || PIPES.oem;
  const g = new THREE.LatheGeometry([[R - .0032, len - .012], [R - .0028, len + .0012], [R - .0014, len + .0025], [R + .0008, len + .0025], [R + .0014, len], [R + .0012, len - .009], [R, len - .011], [R, len * .5], [R, 0]].map(p => new THREE.Vector2(...p)), 44); g.rotateX(Math.PI / 2);
  if (HEAT[mat]) { const H = HEAT[mat].map(c => new THREE.Color(c)); const P = g.attributes.position, c = new Float32Array(P.count * 3), q = new THREE.Color(); for (let i = 0; i < P.count; i++) { const t = Math.max(0, Math.min(3.999, P.getZ(i) / len * 4.4)), k = Math.floor(t); q.copy(H[k]).lerp(H[k + 1], t - k); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  add(shop, mat === 'weld' ? 'burnt' : mat, g, place(D(px - len * 1000, py, pz), rear === 'arch' ? 0 : .03, 0, 0), true); add(shop, 'soot', new THREE.CylinderGeometry(R - .0032, R - .0032, len - .012, 36, 1, true).rotateX(Math.PI / 2), place(D(px - len * 500 - 6, py, pz)), true); add(shop, 'gap', new THREE.CircleGeometry(R - .003, 24), place(D(px + 30 - len * 1000, py, pz)), true);
  // the silencer it comes out of
  if (rear === 'arch') { const X = new THREE.Matrix4().makeRotationX(Math.PI / 2), x = px - len * 1000; add(shop, 'pipeSatin', lathe([[.03, .006], [.055, .004], [.078, -.004], [.090, -.016], [.094, -.032]], 36).applyMatrix4(X), place(D(x, py, pz)), true); add(shop, 'steel', new THREE.CylinderGeometry(.094, .094, .34, 36, 1, true).applyMatrix4(X), place(D(x - 202, py, pz)), true); }
}

export const HOOD = {
  oem() {}, carbon() {},
  vent(shop, probe, hoodAt) {
    for (const [x, y] of [[-430, 290], [-215, 315]]) {
      const c = hoodAt(x, y), nx = hoodAt(x + 30, y), ny = hoodAt(x, y + 30), a = D(...nx).sub(D(...c)), b = D(...ny).sub(D(...c)), n = a.clone().cross(b).normalize(); if (n.y < 0) n.negate();
      const m = new THREE.Matrix4().makeBasis(b.normalize(), n, b.clone().cross(n)).setPosition(D(...c));
      const f = rounded([[-.13, -.070], [.13, -.055], [.12, .070], [-.13, .070]], .018); const flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
      add(shop, 'black', slab(f, .003).applyMatrix4(flat), m, true);
      add(shop, 'carbon', slab(f.map(p => [p[0] * 1.1, p[1] * 1.18]), .009, .003, [f.map(p => [p[0] * .96, p[1] * .92]).reverse()]).applyMatrix4(flat), m, true);
      for (let i = -1; i <= 1; i++) add(shop, 'carbon', rbox(.235, .0035, .042, .0012, 1), place(V(0, .0105, i * .040), -.42, 0, 0).premultiply(m), true);
    }
  },
};
