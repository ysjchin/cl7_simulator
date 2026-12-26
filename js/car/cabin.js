// Right-hand-drive cabin: dash, cluster, Recaro seats, Momo wheel, six-speed lever.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Shop } from './surface.js';
import { canvasTex } from './materials.js';
import { D as D0, V, add, place, rbox, cyl, ball, ring, lathe, tube, slab, rounded, loft } from './kit.js';
import { hermite } from './body.js';
import { CABIN } from './shape.js';

const TAU = Math.PI * 2, FWD = 110;
const D = (x, y, z) => D0(x - FWD, y, z);                                  // cabin coordinates start 110 mm further back
export const EYE = [1580 - FWD, 372, 1195];                                     // driver's eye, design mm
export const WHEEL = { c: [1072 - FWD, 372, 884], tilt: 24 * Math.PI / 180 };
export const LEVER = { c: [1196 - FWD, 8, 548], len: .196 };

// ── instrument cluster ────────────────────────────────────────────────────────
const CL = { w: .312, h: .117, px: 1344, py: 504 };
export const CLUSTER = { c: [918 - FWD, 372, 947], tilt: .32 };
const DIAL = { tach: [300, 262, 178], speed: [686, 252, 214], fuel: [1066, 262, 150] };
const A0 = Math.PI * .75, SW = Math.PI * 1.5;                              // 7:30 round to 4:30
export const TACH_MAX = 9000, SPEED_MAX = 180;
function clusterArt(g, w, h) {
  g.fillStyle = '#050506'; g.fillRect(0, 0, w, h);
  const F = (s, px, x, y, c, wt = 600) => { g.font = `${wt} ${px}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const dial = ([cx, cy, r], n, sub, label, red, fs) => {
    const bg = g.createRadialGradient(cx, cy, r * .2, cx, cy, r); bg.addColorStop(0, '#1a0709'); bg.addColorStop(.75, '#0e0f10'); bg.addColorStop(1, '#17181a');
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#8f9499'; g.stroke();
    if (red) { g.strokeStyle = '#e01526'; g.lineWidth = 11; g.beginPath(); g.arc(cx, cy, r - 15, A0 + SW * red, A0 + SW); g.stroke(); }
    for (let i = 0; i <= n * sub; i++) {
      const a = A0 + SW * i / (n * sub), big = i % sub === 0, r0 = r - (big ? 34 : 22), r1 = r - 9;
      g.strokeStyle = red && i / (n * sub) >= red ? '#ff4040' : '#ffd9d2'; g.lineWidth = big ? 5 : 2.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      if (big) F(label(i / sub), fs, cx + Math.cos(a) * (r - 56), cy + Math.sin(a) * (r - 56) + 2, '#fff1ee');
    }
  };
  dial(DIAL.tach, 9, 5, i => i, 8.4 / 9, 40); dial(DIAL.speed, 9, 4, i => i * 20, 0, 40);
  F('×1000 rpm', 21, 300, 338, '#ff6a5c', 500); F('km/h', 26, 686, 330, '#ff6a5c', 500);
  // fuel and temperature share the right-hand pod
  { const [cx, cy, r] = DIAL.fuel; const bg = g.createRadialGradient(cx, cy, 20, cx, cy, r); bg.addColorStop(0, '#1a0709'); bg.addColorStop(1, '#121315'); g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#8f9499'; g.stroke();
    for (const [s, t] of [[-1, ['E', 'F']], [1, ['H', 'C']]]) { for (let i = 0; i <= 4; i++) { const a = (s < 0 ? Math.PI : 0) + s * -(i - 2) * .30; g.strokeStyle = '#ffd9d2'; g.lineWidth = i % 2 ? 2.5 : 5; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 34), cy + Math.sin(a) * (r - 34)); g.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); g.stroke(); }
      F(t[0], 26, cx + s * 84, cy + 84, s > 0 ? '#ffd9d2' : '#ff4040'); F(t[1], 26, cx + s * 84, cy - 84, s > 0 ? '#ff4040' : '#ffd9d2'); }
  }
  g.fillStyle = '#1a0508'; g.fillRect(616, 372, 140, 34); F('008421', 30, 686, 390, '#ff5a4a');
}

export function buildCluster() {
  const grp = new THREE.Group(), tex = canvasTex(CL.px, CL.py, clusterArt); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  document.fonts?.load?.('600 40px "Barlow Condensed"').then(() => { clusterArt(tex.image.getContext('2d'), CL.px, CL.py); tex.needsUpdate = true; }).catch(() => {});
  const face = new THREE.Mesh(new THREE.PlaneGeometry(CL.w, CL.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); grp.add(face);
  const red = new THREE.MeshBasicMaterial({ color: '#ff2a1e', toneMapped: false }), cap = new THREE.MeshStandardMaterial({ color: '#141517', roughness: .4 });
  const at = ([x, y]) => [(x / CL.px - .5) * CL.w, (.5 - y / CL.py) * CL.h];
  const needle = (d, len, w = .0018) => { const n = new THREE.Group(), b = new THREE.Mesh(new THREE.PlaneGeometry(len, w).translate(len / 2 - .006, 0, 0), red), c = new THREE.Mesh(new THREE.CircleGeometry(.0072, 20), cap); c.position.z = .0008; n.add(b, c); const [x, y] = at(d); n.position.set(x, y, .003); grp.add(n); return n; };
  const k = CL.w / CL.px, tach = needle(DIAL.tach, 158 * k), speed = needle(DIAL.speed, 192 * k), fuel = needle(DIAL.fuel, 118 * k, .0014), temp = needle(DIAL.fuel, 118 * k, .0014);
  fuel.rotation.z = Math.PI - .33; temp.rotation.z = -.02;
  const lamp = (x, y, w, h, colour) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: colour, toneMapped: false })); m.position.set(...at([x, y]), .0015); grp.add(m); return m; };
  const vtec = lamp(300, 398, .016, .0045, '#39d06a'), shift = lamp(300, 60, .012, .0045, '#ff2222');
  return { group: grp, set(rpm, kmh, vt) {
    tach.rotation.z = -(A0 + SW * Math.max(0, Math.min(1.02, rpm / TACH_MAX))); speed.rotation.z = -(A0 + SW * Math.max(0, Math.min(1.1, Math.abs(kmh) / SPEED_MAX)));
    vtec.visible = vt > .5; shift.visible = rpm > 8000;
  } };
}

// ── steering wheel, centre at the origin, driver at +z ────────────────────────
export function buildSteering(M, atlas, kind) {
  const s = new Shop(), sport = kind === 'suede', R = sport ? .165 : .183, t = sport ? .0145 : .0155;
  s.geo(sport ? 'suede' : 'leather', new THREE.TorusGeometry(R, t, 14, 64));
  if (sport) {
    for (const a of [0, Math.PI, -Math.PI / 2]) { const g = slab(rounded([[.025, -.022], [R, -.014], [R, .014], [.025, .022]], .004), .004, .001, [rounded([[.075, -.010], [R - .028, -.007], [R - .028, .007], [.075, .010]], .005).reverse()]); s.geo('steel', g.applyMatrix4(place(V(0, 0, -.028), 0, 0, a))); }
    s.geo('castBlack', new THREE.CylinderGeometry(.052, .052, .03, 36).rotateX(Math.PI / 2).translate(0, 0, -.022)); s.geo('gloss', new THREE.CylinderGeometry(.026, .028, .012, 28).rotateX(Math.PI / 2).translate(0, 0, -.003));
    s.geo('red', new THREE.TorusGeometry(R, t + .0004, 10, 4, .06).rotateZ(Math.PI / 2 - .03));
  } else {
    const pad = rounded([[-.082, .046], [.082, .046], [.074, -.012], [.040, -.066], [-.040, -.066], [-.074, -.012]], .028);
    s.geo('leather', slab(pad, .044, .010, [], 3).translate(0, 0, -.030));
    for (const f of [1, -1]) {
      s.geo('dashTrim', slab(rounded([[f * .070, .030], [f * (R - .004), .020], [f * (R - .004), -.014], [f * .068, -.022]], .008), .014, .004).translate(0, 0, -.026));
      s.geo('leather', slab(rounded([[f * .012, -.055], [f * .044, -.060], [f * .070, -R + .016], [f * .036, -R + .004]], .006), .014, .004).translate(0, 0, -.026));
    }
    const H = [[-27, -31], [-36, 31], [-22, 31], [-17.5, 6], [17.5, 6], [22, 31], [36, 31], [27, -31], [14, -31], [16, -5], [-16, -5], [-14, -31]].map(p => [p[0] * .00046, p[1] * .00046]);
    s.geo('chrome', slab(H, .003).translate(0, 0, .0135)); s.geo('decal', atlas.card('srs', .036, .009), place(V(0, -.038, .0148)));
  }
  s.geo('castBlack', new THREE.CylinderGeometry(.034, .046, .16, 24).rotateX(Math.PI / 2).translate(0, 0, -.11));
  return s.build(M);
}

export function buildKnob(M, atlas, kind) {
  const s = new Shop(), mat = { alu: 'knobAlu', white: 'knobWhite', black: 'leather', ti: 'knobTi' }[kind], L = LEVER.len;
  s.geo('steel', cyl(.0055, L, 12).translate(0, L / 2, 0));
  if (kind === 'black') s.geo(mat, new THREE.CapsuleGeometry(.021, .036, 6, 20).translate(0, L + .012, 0)); else if (kind === 'alu') s.geo(mat, lathe([[.0085, -.022], [.0105, -.010], [.0145, .006], [.0188, .022], [.0205, .034], [.0195, .044], [.0150, .0525], [.0080, .0565], [0, .0575]].map(p => [p[0], p[1] + L]), 32)); else s.geo(mat, ball(.0258, 28, 20).translate(0, L + .012, 0));
  s.geo('decal', atlas.card('knob', .026, .026).rotateX(-Math.PI / 2 + .15).translate(0, L + (kind === 'alu' ? .0582 : kind === 'black' ? .0535 : .0384), kind === 'alu' ? 0 : .003));
  s.geo('steel', new THREE.CylinderGeometry(.0105, .013, .012, 20).translate(0, L - .016, 0));
  // leather boot, narrow at the top
  const b = []; for (let i = 0; i <= 10; i++) { const t = i / 10, r = .012 + .050 * Math.pow(1 - t, 1.5) + .0025 * Math.sin(i * 2.4); b.push([r, t * .118]); } s.geo('leather', lathe(b, 28));
  return s.build(M);
}

// ── seats ─────────────────────────────────────────────────────────────────────
function seat(s, y, kind, back = 0) {
  const bucket = kind === 'bucket', m = place(D(1500, y, 300)), M2 = g => g.applyMatrix4(m);
  const cloth = bucket ? 'suede' : 'cloth', shell = bucket ? 'carbon' : 'seatSide';
  // local: x across, y up, z rearward. cushion from the knee (z=0) to the hip (z=.5)
  const cushion = (w, b, mat, y0) => { const S = []; for (let i = 0; i <= 8; i++) { const t = i / 8, z = .03 + .50 * t, top = .175 - .035 * t + .012 * Math.sin(Math.PI * t), bol = b * (.55 + .45 * Math.sin(Math.PI * Math.min(1, t * .8 + .2))), e = i === 0 ? .03 : 0; S.push([[-w, y0], [-w - .012, top * .75], [-w + .008, top + bol - e], [-w + .05, top + bol - e], [-w + .085, top - e], [0, top - .008 - e], [w - .085, top - e], [w - .05, top + bol - e], [w - .008, top + bol - e], [w + .012, top * .75], [w, y0]].map(([x, yy]) => V(x, yy, z))); } s.geo(mat, M2(loft(S, { closed: true, soft: true, caps: true }))); };
  cushion(.262, bucket ? .075 : .045, cloth, .03);
  const rake = .36, bk = [];                                              // backrest leans back 20°
  const H = bucket ? .86 : .62;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, h = .10 + H * t, zc = .52 + h * rake * .9, w = (bucket ? .275 : .268) - (bucket ? .13 * Math.max(0, t - .72) / .28 : .06 * t * t), sh = Math.exp(-(((t - (bucket ? .62 : .55)) / .30) ** 2)), bol = (bucket ? .10 : .068) * (.35 + .65 * sh), th = .085 - .02 * t, r = i === 14 ? .02 : 0;
    bk.push([[-w, th], [-w - .006, .01], [-w + .012, -bol], [-w + .045, -bol + .004], [-w + .095, -.004 + r], [0, .008 + r], [w - .095, -.004 + r], [w - .045, -bol + .004], [w - .012, -bol], [w + .006, .01], [w, th], [0, th + .012]].map(([x, z]) => V(x, h - (z < 0 ? r : 0), zc + z)));
  }
  s.geo(cloth, M2(loft(bk, { closed: true, soft: true, caps: true })));
  const plate = (h, off) => V(0, h, .52 + h * rake * .9 + off);
  if (bucket) for (const f of [-1, 1]) s.geo('black', M2(slab(rounded([[f * .06, -.02], [f * .13, -.03], [f * .12, .025], [f * .07, .025]], .012), .004).applyMatrix4(place(plate(.72, -.004), -.32))));
  else { // head restraint on two posts
    const hr = rbox(.25, .165, .085, .04, 3); s.geo(cloth, M2(hr.applyMatrix4(place(plate(.86, .032), -.30)))); for (const f of [-1, 1]) s.geo('steel', M2(cyl(.006, .12, 8).applyMatrix4(place(plate(.76, .035).add(V(f * .055, 0, 0)), .32))));
  }
  s.geo('decal', M2(s.atlas.card('recaro', .11, .022).applyMatrix4(place(plate(bucket ? .80 : .655, -.012), .32 - Math.PI * 0, Math.PI, 0))));
  s.geo('black', M2(rbox(.40, .05, .46, .01, 1).translate(0, .01, .28)));
}

export function buildSeats(M, atlas, kind) { const s = new Shop(); s.atlas = atlas; seat(s, 372, kind); seat(s, -372, kind); return s.build(M); }

export function buildRear(M, atlas, strip) {
  const s = new Shop();
  if (strip === 'none') {
    const S = [], W = .66; for (const [x, z] of [[2110, 545], [2125, 600], [2300, 590], [2480, 560], [2520, 600], [2580, 760], [2650, 940], [2690, 1035], [2760, 1040], [2760, 545]]) S.push([x, z]);
    const sec = [-W, -W * .96, -W * .5, -W * .46, -.02, .02, W * .46, W * .5, W * .96, W].map((y, i) => { const e = i === 0 || i === 9 ? 20 : i === 3 || i === 6 ? 0 : i === 4 || i === 5 ? 10 : 0; return S.map(([x, z], k) => D(x + (k > 3 && k < 7 ? e : 0), y * 1000, z - (k > 0 && k < 4 ? e : 0))); });
    s.geo('cloth', loft(sec, { closed: true, soft: true, caps: true }));
    for (const y of [-400, 400]) s.geo('cloth', rbox(.24, .13, .09, .035, 3), place(D(2700, y, 1062), -.35));
  } else {
    s.geo('floorMetal', rbox(1.22, .012, .60, .004, 1), place(D(2380, 0, 420), .10)); s.geo('floorMetal', rbox(1.22, .55, .012, .004, 1), place(D(2700, 0, 690), -.18));
    for (let i = -2; i <= 2; i++) s.geo('floorMetal', rbox(.05, .012, .50, .005, 1), place(D(2380, i * 210, 428), .10));
  }
  if (strip === 'race') {                                                 // bolt-in half cage
    const T = p => s.geo('cage', tube(p.map(q => D(...q)), .019, 48, 10));
    T([[1960, -610, 330], [1960, -640, 700], [1965, -625, 1040], [1980, -520, 1300], [1985, -380, 1352], [1985, 0, 1368], [1985, 380, 1352], [1980, 520, 1300], [1965, 625, 1040], [1960, 640, 700], [1960, 610, 330]]);
    T([[1985, 440, 1340], [1970, 0, 980], [1960, -560, 480]]); T([[1965, -622, 900], [1965, 622, 900]]);
    for (const y of [-430, 430]) T([[1990, y, 1340], [2350, y * .98, 1140], [2720, y * .95, 760]]);
  }
  return s.build(M);
}

// ── everything that never changes ─────────────────────────────────────────────
export function buildCabin(M, atlas) {
  const s = new Shop(), G = (mat, g, m, both) => add(s, mat, g, m, both);
  // dash: one profile swept across the car, taller in front of the driver
  const foot = [0, 2].map(k => { const r = CABIN.slice(0, 5).map(q => q[0]); return hermite(r.map(q => q[1]), r.map(q => q[k])); });      // foot of the windscreen
  const prof = y => {
    const k = Math.exp(-(((y - 372) / 178) ** 4)), c = Math.exp(-((y / 170) ** 6)), e = Math.max(0, (Math.abs(y) - 640) / 80), t = Math.abs(y) / 720;
    const q = Math.min(706, Math.abs(y)), base = [foot[0](q) + FWD + 10, foot[1](q) - 14];
    const low = [base[0] - 6, base[1] - 90], plain = [low, base, [600, 966], [760, 975], [850, 984], [900, 985], [930, 974], [946, 955], [952, 936], [962, 880], [975, 800], [985, 730], [970, 660], [930, 590], [840, 560]];
    const hood = [low, base, [600, 968], [760, 992], [850, 1036], [915, 1053], [950, 1045], [952, 1025], [902, 1012], [926, 868], [990, 800], [985, 730], [970, 660], [930, 590], [840, 560]];
    return plain.map(([x, z], i) => [x + (hood[i][0] - x) * k + (i > 1 ? -30 * e : 0) + c * [0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 22, 34, 60, 110, 120][i], z + (hood[i][1] - z) * k]);
  };
  const ys = []; for (let y = -735; y <= 735; y += 15) ys.push(y);
  s.geo('dash', loft(ys.map(y => prof(y).map(([x, z]) => D(x, y, z))), { closed: false, soft: true }));
  // passenger airbag seam and trim strip
  G('dashTrim', rbox(.50, .030, .010, .004, 1), place(D(968, -400, 846), .06)); G('dashTrim', rbox(.10, .030, .010, .004, 1), place(D(962, 640, 846), .06));
  // centre stack
  { const st = new THREE.Matrix4().multiplyMatrices(place(D(1012, 0, 792)), new THREE.Matrix4().makeRotationX(-.16));
    s.geo('dashTrim', rbox(.292, .360, .030, .014, 2), st.clone()); const on = (g, y, z = .0162, mat = 'atlasCard') => s.geo(mat, g, st.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, z)));
    on(atlas.card('audio', .252, .111), .018); on(atlas.card('hvac', .252, .086), -.092);
    for (const x of [-.066, .066]) { s.geo('black', rbox(.118, .058, .012, .008, 1), st.clone().multiply(new THREE.Matrix4().makeTranslation(x, .124, .012))); for (let i = -2; i <= 2; i++) s.geo('dash', rbox(.106, .0026, .012, .001, 1), st.clone().multiply(new THREE.Matrix4().compose(V(x, .124 + i * .0095, .0175), new THREE.Quaternion().setFromEuler(new THREE.Euler(.4, 0, 0)), V(1, 1, 1)))); }
    for (const x of [-.078, .078]) { s.geo('knobAlu', new THREE.CylinderGeometry(.022, .025, .016, 28).rotateX(Math.PI / 2), st.clone().multiply(new THREE.Matrix4().makeTranslation(x * 1.03, -.092, .022))); }
    s.geo('red', rbox(.022, .010, .006, .002, 1), st.clone().multiply(new THREE.Matrix4().makeTranslation(0, .124, .017)));
  }
  for (const y of [640, -640]) { const m = place(D(955, y, 905)); s.geo('dashTrim', new THREE.TorusGeometry(.040, .005, 10, 32), m); s.geo('black', new THREE.CircleGeometry(.040, 28), m); for (let i = -2; i <= 2; i++) s.geo('dash', rbox(.066, .0026, .012, .001, 1), place(D(958, y, 905 + i * 13), .3)); }
  // console, lever plinth, handbrake, armrest
  s.geo('dash', loft([[1000, 128, 640], [1080, 120, 590], [1160, 112, 566], [1320, 108, 556], [1420, 104, 540], [1560, 100, 530], [1840, 100, 520]].map(([x, w, z]) => [[-w, 300], [-w, z - 24], [-w + 20, z], [w - 20, z], [w, z - 24], [w, 300]].map(([y, zz]) => D(x, y, zz))), { closed: false, soft: false }));
  s.geo('dashTrim', rbox(.150, .008, .190, .003, 1), place(D(1200, 0, 566), .05)); s.geo('chrome', ring(.060, .003, 40, 8).rotateX(Math.PI / 2 + .05), place(D(1196, 0, 571)));
  for (const y of [-38, 38]) s.geo('black', new THREE.CylinderGeometry(.036, .034, .004, 28), place(D(1385, y, 552)));
  s.geo('leather', rbox(.170, .09, .32, .03, 3), place(D(1700, 0, 575)));
  s.geo('leather', tube([D(1610, 62, 545), D(1540, 62, 580), D(1470, 62, 604), D(1400, 62, 620)], .0145, 20, 12)); s.geo('chrome', ball(.0135, 14, 10), place(D(1398, 62, 620)));
  // steering column shroud and stalks
  s.geo('dash', loft([[930, 46, 1.0], [1000, 42, 1], [1040, 38, .92]].map(([x, r, k]) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return D(x, 372 + Math.cos(a) * r * 1.15, 870 - (x - 930) * .10 + Math.sin(a) * r * k - 24); })), { closed: true, soft: true, caps: true }));
  for (const f of [1, -1]) s.geo('castBlack', tube([D(1016, 372 + f * 40, 868), D(1022, 372 + f * 110, 884), D(1026, 372 + f * 165, 896)], .0065, 12, 8));
  // cluster bezel
  s.geo('gloss', slab(rounded([[-.176, -.064], [.176, -.064], [.170, .050], [.10, .070], [-.10, .070], [-.170, .050]], .03), .004), place(D(909, 372, 943), -.32));
  // pedals: accelerator, brake, clutch, foot rest
  for (const [y, w, h, z] of [[540, .052, .15, 400], [420, .078, .062, 440], [300, .064, .062, 440], [205, .06, .14, 400]]) { s.geo('alu', rbox(w, h, .008, .004, 1), place(D(840, y, z), -.55)); for (let i = -1; i <= 1; i++) s.geo('rubber', rbox(w * .8, .006, .004, .002, 1), place(D(845, y, z + i * 16), -.55)); if (h < .1) s.geo('castBlack', tube([D(842, y, z), D(760, y, z + 90), D(740, y, z + 180)], .008, 8, 6)); }
  // door cards
  { const X = []; for (let x = 600; x <= 2620; x += 40) X.push(x); const card = X.map(x => { const top = 903 + (x - 600) * .055 - 18 * Math.max(0, (x - 1700) / 900) ** 2, arm = Math.exp(-(((x - 1420) / 330) ** 4)) + Math.exp(-(((x - 2250) / 260) ** 4)), bow = 14 * Math.sin((x - 600) / 2020 * Math.PI); return [[762 + bow * .2, top + 6], [742 + bow * .2, top], [728 + bow, top - 40], [736 + bow, top - 150], [736 + bow - 62 * arm, top - 206], [738 + bow - 66 * arm, top - 246], [744 + bow, top - 290], [748 + bow, 470], [762, 340]].map(([y, z]) => D(x, y, z)); });
    G('door', loft(card.reverse(), { closed: false, soft: true }), undefined, true);
    for (const x of [1330, 2170]) { G('dashTrim', rbox(.012, .030, .34, .005, 1), place(D(x, 742, 850)), true); G('chrome', rbox(.012, .022, .080, .005, 1), place(D(x - 120, 728, 878)), true); G('black', new THREE.CylinderGeometry(.072, .072, .006, 28).rotateZ(Math.PI / 2), place(D(x - 210, 742, 470)), true); } }
  // floor, tunnel, parcel shelf, firewall
  s.geo('carpet', rbox(1.50, .012, 1.52, .004, 1), place(D(1560, 0, 268))); s.geo('carpet', rbox(1.50, .30, .012, .004, 1), place(D(760, 0, 400), -.5)); s.geo('carpet', rbox(1.50, .28, .012, .004, 1), place(D(2110, 0, 400)));
  s.geo('carpet', loft([[2770, 690, 1030], [2930, 640, 1062], [3150, 575, 1088], [3340, 440, 1098]].map(([x, w, z]) => [D(x, -w, z), D(x, w, z)]), { closed: false }), undefined);
  // mirror, visors, roof lamp
  s.geo('black', rbox(.262, .070, .026, .016, 3), place(D(1050, 10, 1296), .10, .22, 0)); s.geo('mirror', rbox(.246, .056, .002, .001, 1), place(D(1064, 13, 1294.6), .10, .22, 0)); s.geo('black', tube([D(1040, 8, 1302), D(1010, 4, 1316), D(985, 0, 1322)], .008, 8, 8));
  for (const y of [-355, 355]) s.geo('headliner', rbox(.34, .010, .13, .005, 1), place(D(1185, y * .96, 1338), -.22)); s.geo('headliner', rbox(.15, .02, .11, .008, 2), place(D(1330, 0, 1372), -.1));
  return s.build(M);
}
