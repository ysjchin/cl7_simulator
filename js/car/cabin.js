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
  g.fillStyle = '#060304'; g.fillRect(0, 0, w, h);
  // the ring lights spill over the black surround
  for (const [cx, cy, r] of Object.values(DIAL)) { const l = g.createRadialGradient(cx, cy, r * .9, cx, cy, r + 96); l.addColorStop(0, 'rgba(255,30,18,.62)'); l.addColorStop(.35, 'rgba(190,14,10,.30)'); l.addColorStop(1, 'rgba(120,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }
  const lit = (blur, f) => { g.shadowColor = '#ff2214'; g.shadowBlur = blur; f(); g.shadowBlur = 0; };
  const F = (s, px, x, y, c, wt = 600) => { g.font = `${wt} ${px}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const dial = ([cx, cy, r], n, sub, label, red, fs) => {
    const bg = g.createRadialGradient(cx, cy, r * .2, cx, cy, r); bg.addColorStop(0, '#1a0709'); bg.addColorStop(.75, '#0e0f10'); bg.addColorStop(1, '#17181a');
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); lit(16, () => { g.lineWidth = 6; g.strokeStyle = '#ff4a38'; g.stroke(); });
    if (red) { g.strokeStyle = '#e01526'; g.lineWidth = 11; g.beginPath(); g.arc(cx, cy, r - 15, A0 + SW * red, A0 + SW); g.stroke(); }
    for (let i = 0; i <= n * sub; i++) {
      const a = A0 + SW * i / (n * sub), big = i % sub === 0, r0 = r - (big ? 34 : 22), r1 = r - 9;
      g.strokeStyle = red && i / (n * sub) >= red ? '#ff2a20' : '#ff9a8a'; g.lineWidth = big ? 5 : 2.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      if (big) lit(12, () => F(label(i / sub), fs, cx + Math.cos(a) * (r - 56), cy + Math.sin(a) * (r - 56) + 2, '#ffa595'));
    }
  };
  dial(DIAL.tach, 9, 5, i => i, 8.4 / 9, 40); dial(DIAL.speed, 9, 4, i => i * 20, 0, 40);
  F('×1000 rpm', 21, 300, 338, '#ff6a5c', 500); F('km/h', 26, 686, 330, '#ff6a5c', 500);
  // fuel and temperature share the right-hand pod
  { const [cx, cy, r] = DIAL.fuel; const bg = g.createRadialGradient(cx, cy, 20, cx, cy, r); bg.addColorStop(0, '#1a0709'); bg.addColorStop(1, '#121315'); g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); lit(16, () => { g.lineWidth = 6; g.strokeStyle = '#ff4a38'; g.stroke(); });
    for (const [s, t] of [[-1, ['E', 'F']], [1, ['H', 'C']]]) { for (let i = 0; i <= 4; i++) { const a = (s < 0 ? Math.PI : 0) + s * -(i - 2) * .30; g.strokeStyle = '#ff9a8a'; g.lineWidth = i % 2 ? 2.5 : 5; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 34), cy + Math.sin(a) * (r - 34)); g.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); g.stroke(); }
      F(t[0], 26, cx + s * 84, cy + 84, s > 0 ? '#ffa595' : '#ff4040'); F(t[1], 26, cx + s * 84, cy - 84, s > 0 ? '#ff4040' : '#ffa595'); }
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
  const rim = new THREE.TorusGeometry(R, t, 14, 72);
  if (!sport) { // thumb rests at ten and two, thinner grip below
    const P = rim.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = Math.atan2(y, Math.abs(x)), c = R / Math.hypot(x, y), k = 1 + .20 * Math.exp(-(((a - .52) / .20) ** 2)) + .05 * Math.exp(-(((a + .1) / .3) ** 2)); P.setXYZ(i, x * c + x * (1 - c) * k, y * c + y * (1 - c) * k, P.getZ(i) * (1 + (k - 1) * .5)); }
  }
  s.geo(sport ? 'suede' : 'leather', rim);
  if (sport) {
    for (const a of [0, Math.PI, -Math.PI / 2]) { const g = slab(rounded([[.025, -.022], [R, -.014], [R, .014], [.025, .022]], .004), .004, .001, [rounded([[.075, -.010], [R - .028, -.007], [R - .028, .007], [.075, .010]], .005).reverse()]); s.geo('steel', g.applyMatrix4(place(V(0, 0, -.028), 0, 0, a))); }
    s.geo('castBlack', new THREE.CylinderGeometry(.052, .052, .03, 36).rotateX(Math.PI / 2).translate(0, 0, -.022)); s.geo('gloss', new THREE.CylinderGeometry(.026, .028, .012, 28).rotateX(Math.PI / 2).translate(0, 0, -.003));
    s.geo('red', new THREE.TorusGeometry(R, t + .0004, 10, 4, .06).rotateZ(Math.PI / 2 - .03));
  } else {
    // black all over: a rounded shield for the airbag, broad arms at three and nine, two legs at the bottom
    const pad = rounded([[-.084, .050], [0, .055], [.084, .050], [.090, .006], [.074, -.044], [.040, -.082], [-.040, -.082], [-.074, -.044], [-.090, .006]], [.026, .05, .026, .04, .04, .034, .034, .04, .04]);
    s.geo('leather', slab(pad, .046, .013, [], 4).translate(0, 0, -.030));
    for (const f of [1, -1]) {
      s.geo('leather', slab(rounded([[f * .066, .040], [f * .120, .030], [f * (R - .002), .036], [f * (R - .002), -.026], [f * .124, -.020], [f * .066, -.034]], [.004, .03, .004, .004, .03, .004]), .020, .006, [], 3).translate(0, 0, -.028));
      s.geo('leather', slab(rounded([[f * .010, -.066], [f * .054, -.060], [f * .084, -R + .026], [f * .044, -R + .006]], .008), .016, .005).translate(0, 0, -.027));
    }
    const H = [[-27, -31], [-36, 31], [-22, 31], [-17.5, 6], [17.5, 6], [22, 31], [36, 31], [27, -31], [14, -31], [16, -5], [-16, -5], [-14, -31]].map(p => [p[0] * .00050, p[1] * .00050]), box = k => rounded([[-.0245 * k, .0215 * k], [.0245 * k, .0215 * k], [.0205 * k, -.0215 * k], [-.0205 * k, -.0215 * k]], .006 * k);
    s.geo('chrome', slab(box(1), .0045, .0012, [box(.86).reverse()]).translate(0, 0, .0135)); s.geo('gloss', slab(box(.88), .001).translate(0, 0, .0138)); s.geo('chrome', slab(H, .003, .0006).translate(0, 0, .0146)); s.geo('decal', atlas.card('srs', .034, .0085), place(V(0, -.052, .0166)));
  }
  s.geo('castBlack', new THREE.CylinderGeometry(.034, .046, .16, 24).rotateX(Math.PI / 2).translate(0, 0, -.11));
  return s.build(M);
}

// centre stack coordinates: x across, y up its face, z out of it
const stackAt = (x, y, z = 0, tilt = 0) => new THREE.Matrix4().multiplyMatrices(place(D(1012, 0, 792)), new THREE.Matrix4().makeRotationX(-.16)).multiply(place(V(x, y, z), tilt));
export function buildAudio(M, atlas, kind) {
  const s = new Shop(), dial = (x, y) => { for (const [r, h, m] of [[.0245, .012, 'knobAlu'], [.0190, .015, 'black'], [.0135, .0165, 'knobAlu'], [.0100, .0172, 'black']]) s.geo(m, new THREE.CylinderGeometry(r - .0008, r, h, 28).rotateX(Math.PI / 2), stackAt(x, y, .015 + h / 2)); };
  if (kind === 'screen') { s.geo('gloss', rbox(.232, .136, .010, .006, 2), stackAt(0, .008, .0145)); s.geo('atlasCard', atlas.card('screen', .206, .113), stackAt(0, .010, .0200)); for (let i = 0; i < 5; i++) s.geo('knobAlu', rbox(.003, .003, .002, .001, 1), stackAt(-.1095, .050 - i * .020, .0200)); }
  else s.geo('atlasCard', atlas.card('audio', .252, .111), stackAt(0, .018, .0162));
  s.geo('atlasCard', atlas.card('hvac', .252, .086), stackAt(0, -.104, .0162)); for (const x of [-1, 1]) dial(x * .0805, -.104);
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
    const k = Math.exp(-(((y - 372) / 218) ** 4)), r = Math.exp(-(((y - 372) / 214) ** 8)), c = Math.exp(-((y / 170) ** 6)), e = Math.max(0, (Math.abs(y) - 640) / 80), t = Math.abs(y) / 720;
    const q = Math.min(706, Math.abs(y)), base = [foot[0](q) + FWD + 10, foot[1](q) - 14];
    const low = [base[0] - 6, base[1] - 90], plain = [low, base, [600, 966], [760, 975], [850, 984], [900, 985], [930, 974], [946, 955], [952, 936], [962, 880], [975, 800], [985, 730], [970, 660], [930, 590], [840, 560]];
    const hood = [low, base, [600, 968], [760, 992], [850, 1036], [915, 1053], [950, 1050], [952, 1032], [888, 1016], [932, 872], [990, 800], [985, 730], [970, 660], [930, 590], [840, 560]];
    return plain.map(([x, z], i) => [x + (hood[i][0] - x) * (i > 7 ? r : k) + (i > 1 ? -30 * e : 0) + c * [0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 22, 34, 60, 110, 120][i], z + (hood[i][1] - z) * (i > 7 ? r : k)]);
  };
  const ys = []; for (let y = -735; y <= 735; y += 15) ys.push(y);
  s.geo('dash', loft(ys.map(y => prof(y).map(([x, z]) => D(x, y, z))), { closed: false, soft: true }));
  // passenger airbag seam and trim strip
  G('dashTrim', rbox(.50, .030, .010, .004, 1), place(D(968, -400, 846), .06)); G('dashTrim', rbox(.10, .030, .010, .004, 1), place(D(962, 640, 846), .06));
  // centre stack: black panel, satin silver round the vents and down both edges
  { const at = stackAt; s.geo('black', rbox(.284, .350, .030, .014, 2), at(0, -.006)); s.geo('silver', rbox(.302, .086, .034, .014, 2), at(0, .128)); s.geo('dash', rbox(.262, .036, .070, .015, 3), at(0, .181, -.024)); s.geo('gloss', rbox(.196, .020, .006, .006, 2), at(0, .183, .0095));
    for (const x of [-.0755, .0755]) { s.geo('black', rbox(.112, .062, .012, .008, 1), at(x, .128, .0135)); for (let i = -2; i <= 2; i++) s.geo('dash', rbox(.102, .0026, .013, .001, 1), at(x, .128 + i * .0105, .0195, .4)); s.geo('black', rbox(.012, .010, .006, .002, 1), at(x, .128, .026)); }
    s.geo('gloss', rbox(.024, .034, .006, .004, 1), at(0, .128, .0185)); s.geo('red', new THREE.CylinderGeometry(.0072, .0072, .0012, 3).rotateX(Math.PI / 2), at(0, .127, .0222)); s.geo('gloss', new THREE.CylinderGeometry(.0040, .0040, .0014, 3).rotateX(Math.PI / 2), at(0, .127, .0224));
    G('silver', tube([D(1003, 145, 878), D(1022, 146, 800), D(1034, 145, 716), D(1044, 139, 650), D(1066, 126, 604), D(1104, 116, 578), D(1220, 109, 562), D(1336, 106, 549), D(1420, 101, 536)], .0052, 56, 8), undefined, true);
  }
  // end vents: near-square, in a silver frame
  { const o = k => rounded([[-.052 * k, .044 * k], [.052 * k, .044 * k], [.046 * k, -.044 * k], [-.046 * k, -.044 * k]], .016 * k);
    for (const y of [636, -636]) { const m = place(D(952, y, 900), -.10); s.geo('silver', slab(o(1), .012, .003, [o(.80).reverse()]), m); s.geo('black', slab(o(.84), .003), m); for (let i = -2; i <= 2; i++) s.geo('dash', rbox(.078, .0026, .012, .001, 1), place(D(958, y, 900 + i * 13), .3)); } }
  // console, lever plinth, handbrake, armrest
  s.geo('dash', loft([[1000, 128, 640], [1052, 123, 604], [1088, 119, 583], [1336, 108, 556], [1420, 104, 542], [1560, 100, 530], [1840, 100, 520]].map(([x, w, z]) => [[-w, 300], [-w, z - 24], [-w + 20, z], [w - 20, z], [w, z - 24], [w, 300]].map(([y, zz]) => D(x, y, zz))), { closed: false, soft: false }));
  { const o = k => rounded([[-.078 * k, -.112 * k], [.078 * k, -.112 * k], [.086 * k, .112 * k], [-.086 * k, .112 * k]], .030 * k), m = place(D(1208, 4, 568), -Math.PI / 2 + .109); s.geo('silver', slab(o(1), .010, .003, [o(.80).reverse()], 3), m); s.geo('black', slab(o(.84), .004), m); }
  for (const y of [-38, 38]) s.geo('black', new THREE.CylinderGeometry(.036, .034, .004, 28), place(D(1385, y, 552)));
  s.geo('leather', rbox(.170, .09, .32, .03, 3), place(D(1700, 0, 575)));
  s.geo('leather', tube([D(1610, 62, 545), D(1540, 62, 580), D(1470, 62, 604), D(1400, 62, 620)], .0145, 20, 12)); s.geo('chrome', ball(.0135, 14, 10), place(D(1398, 62, 620)));
  // steering column shroud and stalks
  s.geo('dash', loft([[930, 46, 1.0], [1000, 42, 1], [1040, 38, .92]].map(([x, r, k]) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return D(x, 372 + Math.cos(a) * r * 1.15, 870 - (x - 930) * .10 + Math.sin(a) * r * k - 24); })), { closed: true, soft: true, caps: true }));
  for (const f of [1, -1]) s.geo('castBlack', tube([D(1016, 372 + f * 40, 868), D(1022, 372 + f * 110, 884), D(1026, 372 + f * 165, 896)], .0065, 12, 8));
  // cluster bezel
  s.geo('gloss', slab(rounded([[-.176, -.064], [.176, -.064], [.170, .050], [.10, .070], [-.10, .070], [-.170, .050]], .03), .004), place(D(912, 372, 943), -.32));
  // pedals: accelerator, brake, clutch, foot rest
  for (const [y, w, h, z] of [[540, .052, .15, 400], [420, .078, .062, 440], [300, .064, .062, 440], [205, .06, .14, 400]]) { s.geo('alu', rbox(w, h, .008, .004, 1), place(D(840, y, z), -.55)); { const nx = Math.round(w / .017), ny = Math.round(h / .017), m = place(D(840, y, z), -.55); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) s.geo('rubber', new THREE.CircleGeometry(.0052, 9), m.clone().multiply(new THREE.Matrix4().makeTranslation((a + .5 - nx / 2) * .0165, (b + .5 - ny / 2) * .0168, .0046))); } if (h < .1) s.geo('castBlack', tube([D(842, y, z), D(760, y, z + 90), D(740, y, z + 180)], .008, 8, 6)); }
  // door cards
  { const X = []; for (let x = 600; x <= 2620; x += 40) X.push(x); const card = X.map(x => { const top = 903 + (x - 600) * .055 - 18 * Math.max(0, (x - 1700) / 900) ** 2, arm = Math.exp(-(((x - 1420) / 330) ** 4)) + Math.exp(-(((x - 2250) / 260) ** 4)), bow = 14 * Math.sin((x - 600) / 2020 * Math.PI); return [[762 + bow * .2, top + 6], [742 + bow * .2, top], [728 + bow, top - 40], [736 + bow, top - 150], [736 + bow - 62 * arm, top - 206], [738 + bow - 66 * arm, top - 246], [744 + bow, top - 290], [748 + bow, 470], [762, 340]].map(([y, z]) => D(x, y, z)); });
    G('door', loft(card.reverse(), { closed: false, soft: true }), undefined, true);
    for (const x of [1330, 2170]) { G('silver', tube([D(x - 170, 742, 842), D(x - 120, 714, 852), D(x, 706, 858), D(x + 120, 714, 852), D(x + 170, 742, 842)], .010, 24, 8), undefined, true); G('chrome', rbox(.012, .022, .080, .005, 1), place(D(x - 120, 728, 878)), true); G('black', new THREE.CylinderGeometry(.072, .072, .006, 28).rotateZ(Math.PI / 2), place(D(x - 210, 742, 470)), true); } }
  // floor, tunnel, parcel shelf, firewall, inner sills
  G('carpet', loft(Array.from({ length: 14 }, (_, i) => { const x = 740 + i * 146; return [[738, 262], [752, 300], [764, 330], [774, 360]].map(([y, z]) => D(x, y, z)); }), { closed: false, soft: true }), undefined, true);
  s.geo('carpet', rbox(1.50, .012, 1.52, .004, 1), place(D(1560, 0, 268))); s.geo('carpet', rbox(1.50, .30, .012, .004, 1), place(D(760, 0, 400), -.5)); s.geo('carpet', rbox(1.50, .28, .012, .004, 1), place(D(2110, 0, 400)));
  s.geo('carpet', loft([[2770, 690, 1030], [2930, 640, 1062], [3150, 575, 1088], [3340, 440, 1098]].map(([x, w, z]) => [D(x, -w, z), D(x, w, z)]), { closed: false }), undefined);
  // mirror, visors, roof lamp
  s.geo('black', rbox(.262, .070, .026, .016, 3), place(D(1050, 10, 1296), .10, .22, 0)); s.geo('mirror', rbox(.246, .056, .002, .001, 1), place(D(1064, 13, 1294.6), .10, .22, 0)); s.geo('black', tube([D(1040, 8, 1302), D(1010, 4, 1316), D(985, 0, 1322)], .008, 8, 8));
  for (const y of [-355, 355]) s.geo('headliner', rbox(.34, .010, .13, .005, 1), place(D(1185, y * .96, 1338), -.22)); s.geo('headliner', rbox(.15, .02, .11, .008, 2), place(D(1330, 0, 1372), -.1));
  return s.build(M);
}
