// Fixed exterior details: lamp internals, badges, handles, mirrors, wipers, plates.
import * as THREE from '../../vendor/three/three.module.min.js';
import { at } from './body.js';
import { D, V, MIRROR, add, facing, place, rbox, cyl, ball, ring, lathe, tube, slab, rounded, loft } from './kit.js';

// surface frame in car space from the body probe
export const surf = (probe, u, z, off = 0) => { const q = probe(u, z), n = V(q.n[1], q.n[2], q.n[0]).normalize(); return { p: D(...q.p).addScaledVector(n, off / 1000), n }; };
const X90 = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const toZ = g => g.applyMatrix4(X90);                                     // cylinder axis y -> z

export function hBadge(shop, m, w, back) {
  const k = w / 108, T = (h, a, b, r) => rounded([[-b, -h], [b, -h], [a, h], [-a, h]], r).map(p => [p[0] * k / 1000, p[1] * k / 1000]);
  const put = (mat, g, dz = 0) => shop.geo(mat, g.translate(0, 0, dz), m);
  put('chrome', slab(T(43, 54, 43, 20), .009 * k + .002, .0022, [T(36, 46.5, 36, 15).reverse()]));
  const H = [[-27, -31], [-36, 31], [-22, 31], [-17.5, 6], [17.5, 6], [22, 31], [36, 31], [27, -31], [14, -31], [16, -5], [-16, -5], [-14, -31]].map(p => [p[0] * k / 1000, p[1] * k / 1000]);
  put('chrome', slab(H, .008 * k + .002, .0018), .001);
  put(back, slab(T(39, 50, 39.5, 17), .002), .0002);
}

export function buildDetails(shop, body, atlas) {
  const { probe, glassAt } = body, S = (u, z, off) => surf(probe, u, z, off);
  const L = m => MIRROR.clone().multiply(m).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));   // same card on the left, still readable

  // ── headlamps, inboard to outboard: high-beam reflector, cornering round, HID projector, indicator bulb
  {
    const up = V(0, 1, 0), at3 = (u, z, off, aim) => facing(S(u, z, off).p, aim, up);
    const mh = at3(604, 664, -40, V(.10, 0, -1)), mm = at3(712, 661, -40, V(.22, 0, -1)), mp = at3(798, 674, -40, V(.30, 0, -1)), mt = at3(850, 684, -22, V(.75, .05, -.7));
    const bowl = (r, d) => toZ(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(.007 + (r - .007) * i / 8, -d + d * 1.1 * (i / 8) ** 2)), 32));
    // high beam: deep bowl inside a long tube with two bright rims
    add(shop, 'reflector', bowl(.041, .034), mh, true); add(shop, 'highBulb', ball(.0085, 12, 8).scale(1, 1, 1.6), place(V(0, 0, -.012)).premultiply(mh), true);
    add(shop, 'chrome', ring(.0425, .0026, 36, 8), place(V(0, 0, .005)).premultiply(mh), true); add(shop, 'lampBlack', toZ(cyl(.050, .034, 32, .046, true)), place(V(0, 0, -.006)).premultiply(mh), true);
    add(shop, 'chrome', ring(.0485, .0016, 36, 6), place(V(0, 0, .012)).premultiply(mh), true);
    // ribbed round between the two
    add(shop, 'lampBlack', toZ(lathe([[.001, -.004], [.018, -.002], [.027, .004], [.029, .002], [.029, -.02]], 28)), mm, true);
    for (let i = -4; i <= 4; i++) { const y = i * .0055, w = 2 * Math.sqrt(Math.max(0, .024 ** 2 - y * y)); add(shop, 'darkChrome', rbox(w, .0012, .003, .0005, 1), place(V(0, y, .0035)).premultiply(mm), true); }
    // projector
    add(shop, 'lampBlack', toZ(lathe([[.0285, .010], [.034, .012], [.038, .002], [.040, -.022]], 32)), mp, true); add(shop, 'chrome', ring(.0305, .0022, 32, 8), place(V(0, 0, .010)).premultiply(mp), true);
    const dome = new THREE.SphereGeometry(.0300, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, .66, 1); toZ(dome); add(shop, 'projector', dome, place(V(0, 0, .007)).premultiply(mp), true);
    add(shop, 'posBulb', ball(.0095, 12, 8), mt, true); add(shop, 'chrome', ring(.0125, .0016, 20, 6), mt, true);
    // black triangle at the inner end sits closer to the glass than the rest of the housing
    const blank = [[414, 672], [492, 690], [520, 606], [396, 594]].map(([u, z]) => S(u, z, -14).p); add(shop, 'lampBlack', loft([[blank[0], blank[1]], [blank[3], blank[2]]], { closed: false }), undefined, true);
  }

  // ── badges and plates
  hBadge(shop, facing(D(-899, 0, 630), V(0, .16, -1)), 116, 'badgeBack');
  { const r = S(at.end, 980, 1.5); hBadge(shop, facing(r.p, r.n), 80, 'badgeBack'); }
  { const e = S(at.r(402), 749, 1.6), m = facing(e.p, e.n); shop.geo('decal', atlas.card('euroR', .150, .030), m); }
  { const e = S(at.r(410), 749, 1.6), m = facing(e.p, e.n); shop.geo('decal', atlas.card('accord', .150, .023), L(m)); }
  shop.geo('decal', atlas.card('euroR', .088, .0176), L(facing(D(-884, 178, 633), V(.12, .1, -1))));

  // ── handles: chrome bar over a scoop pressed into the door
  for (const [x, z] of [[1438, 889], [2408, 947]]) {
    const h = S(at.s(x), z, 0), m = facing(h.p, h.n);
    const dish = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2); toZ(dish); const P = dish.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -P.getZ(i)); dish.computeVertexNormals(); dish.scale(.052, .037, .012);
    const bar = [], cap = []; const sec = (t, o, a, b) => [[-b, -.006], [-b, o * .6], [-b * .55, o], [a * .55, o + .001], [a, o * .6], [a, -.006]].map(([y, z]) => V(t, y, z));
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = -.092 + .130 * t, o = .020 - .013 * Math.pow(t, 7) - .002 * (1 - t); bar.push(sec(x, o, .0125 + .002 * Math.cos(t * 3), .0125 + .009 * Math.max(0, t - .7) / .3 - .003 * Math.sin(t * 3))); }
    for (let i = 0; i <= 8; i++) { const t = i / 8, x = .0405 + .062 * t, o = .0195 - .014 * t * t; cap.push(sec(x, o, .0135 - .008 * t * t, .0215 - .015 * t)); }
    const scoop = new THREE.CircleGeometry(1, 30); scoop.scale(.054, .038, 1);
    add(shop, 'paintDark', scoop, place(V(-.024, -.001, .0008)).premultiply(m), true);
    for (const g of [bar, cap]) add(shop, 'handle', loft(g, { closed: true, soft: true, caps: true }), m, true);
  }

  // ── mirrors: rounded pod with the repeater strip along its lower third
  {
    const e = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p), c = D(735, 905, 1002), m = place(c, 0, -.12, .02), nu = 36, nv = 20;
    const pod = (a0, a1, grow) => { const pts = []; for (let i = 0; i <= nu; i++) { const u = i / nu * Math.PI * 2, r = []; for (let j = 0; j <= nv; j++) { const v = -Math.PI / 2 + (Math.PI * .5 + .22) * j / nv, cx = e(Math.cos(u), .62), cy = e(Math.sin(u), .68), k = e(Math.cos(v), .62); r.push(V(cx * k * (.104 + grow), cy * k * (.066 + .006 * cx + grow), Math.sin(v) * (.088 + grow) * (1 - .18 * cx))); } pts.push(r); } return pts; };
    const pts = pod(0, 1, 0).reverse(), g = loft(pts, { closed: false, soft: true }); { const N = g.attributes.normal, k = nv + 1, t = V(0, 0, 0); for (let i = 0; i <= nu; i++) t.add(V(N.getX(i * k + 1), N.getY(i * k + 1), N.getZ(i * k + 1))); t.normalize(); for (let i = 0; i <= nu; i++) N.setXYZ(i * k, t.x, t.y, t.z); }   // the tip has no area of its own, so borrow a normal
    add(shop, 'paint', g, m, true);
    const P2 = pod(0, 1, .0012), strip = [], z0 = -.030, z1 = -.017;                                          // band cut out of the same shape
    for (let i = 0; i <= 26; i++) { const x = -.080 + .180 * i / 26; strip.push([z0 + .003 * Math.min(1, i / 4), (z0 + z1) / 2, z1].map(y => { let best = null; for (let a = 0; a <= nu; a++) for (let j = 0; j < nv; j++) { const p = P2[a][j]; if (p.z > .01) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (!best || d < best.d) best = { d, p }; } return V(x, y, best.p.z - .002); })); }
    add(shop, 'gap', loft(strip.map(r => [V(r[0].x, r[0].y - .0025, r[0].z + .0012), V(r[2].x, r[2].y + .0025, r[2].z + .0012)]), { closed: false }), m, true); for (const [n, k] of [['indicatorR', m], ['indicatorL', MIRROR.clone().multiply(m)]]) add(shop, n, loft(strip, { closed: false, soft: true }), k);
    const face = rounded([[-.094, -.056], [.092, -.060], [.098, .058], [-.088, .054]], .030);
    add(shop, 'black', slab(face, .012, .002), place(V(0, 0, .012)).premultiply(m), true); add(shop, 'mirror', slab(face.map(p => [p[0] * .93, p[1] * .90]), .001), place(V(0, 0, .0245)).premultiply(m), true);
    // black arm and the triangle it bolts to
    const A = [[-.040, -.016], [.040, -.016], [.034, .012], [-.030, .012]];
    add(shop, 'sash', loft([A.map(([z, y]) => V(.772, .962 + y, .640 + z)), A.map(([z, y]) => V(.800, .960 + y, .672 + z)), A.map(([z, y]) => V(.838, .957 + y * .9, .712 + z * .9))], { caps: true }), undefined, true);
  }

  // ── wipers for a right-hand-drive screen, third stop lamp under the rear glass
  const G = (y, f, off) => { const p = glassAt(y, f), q = glassAt(y, f + .2), t = V(0, q[2] - p[2], q[0] - p[0]).normalize(); return D(...p).add(V(0, t.z, -t.y).multiplyScalar(off / 1000)); };
  for (const [y0, y1] of [[40, 640], [-560, 20]]) {
    const mid = (y0 + y1) / 2;
    shop.geo('sash', tube([G(y0 + 25, .10, 6), G(mid, .15, 6), G(y1 - 10, .12, 6)], .0042, 24, 6));
    shop.geo('sash', tube([G(y0 - 10, -.10, 14), G(y0 + 130, .08, 17), G(mid, .15, 14)], .0055, 18, 6));
    shop.geo('sash', cyl(.013, .022, 14), place(G(y0 - 10, -.12, 6), -.45));
  }
  shop.geo('stopHigh', rbox(.21, .022, .02, .006, 2), place(D(3160, 0, 1120), .2)); shop.geo('dash', rbox(.29, .034, .10, .014, 2), place(D(3112, 0, 1113), .1));
}

// number plates: long 520 × 110 or square 330 × 165, on a black holder
export function buildPlates(shop, body, atlas, style) {
  const long = style === 'long', w = long ? .520 : .330, h = long ? .110 : .165;
  { const m = facing(D(-992, 0, 402), V(0, .03, -1)); shop.geo('black', rbox(w + .014, h + .014, .012, .004, 1), place(V(0, 0, -.0035)).premultiply(m)); shop.geo('plate', atlas.card(long ? 'plateF' : 'plateFs', w, h), place(V(0, 0, .0032)).premultiply(m)); shop.geo('black', rbox(.16, .05, .05, .006, 1), place(V(0, 0, -.034)).premultiply(m)); }
  { const p = surf(body.probe, at.end, long ? 842 : 829, 9).p, m = facing(p, V(0, .06, 1)); shop.geo('black', rbox(w + .012, h + .012, .008, .004, 1), m); shop.geo('plate', atlas.card(long ? 'plateR' : 'plateRs', w, h), place(V(0, 0, .0052)).premultiply(m)); }
}
