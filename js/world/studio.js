// The garage: a dark graphite room with soft boxes, so the white car is the brightest thing in it.
import * as THREE from '../../vendor/three/three.module.min.js';

const panel = (w, h, power, pos, look, color = '#ffffff') => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
  m.position.set(...pos); m.lookAt(...look); return m;
};
export function studioEnv(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(26, 10, 26), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: new THREE.Color(i === 2 ? '#2b2d30' : i === 3 ? '#3a3c3f' : '#26282b') })));
  room.position.y = 4.4; s.add(room);
  s.add(panel(3.4, 13, 7.5, [0, 8.6, 0], [0, 0, 0]));                      // long overhead box
  s.add(panel(1.5, 12, 3.0, [-6.2, 7.6, 0], [0, .4, 0], '#eef3ff'));
  s.add(panel(1.5, 12, 3.0, [6.2, 7.6, 0], [0, .4, 0], '#fff6ea'));
  s.add(panel(16, 2.6, 1.7, [0, 3.0, -12.4], [0, 1, 0], '#f3f6ff'));       // walls of light front and rear
  s.add(panel(16, 2.2, 1.1, [0, 3.0, 12.4], [0, 1, 0]));
  s.add(panel(20, 1.5, 2.3, [-12.4, 3.0, 0], [0, 1, 0]));
  s.add(panel(20, 1.5, 2.3, [12.4, 3.0, 0], [0, 1, 0]));
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose();
  return t;
}
const floorTex = () => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const r = g.createRadialGradient(256, 256, 20, 256, 256, 256); r.addColorStop(0, '#54575b'); r.addColorStop(.35, '#3c3f43'); r.addColorStop(.75, '#222427'); r.addColorStop(1, '#17181a');
  g.fillStyle = r; g.fillRect(0, 0, 512, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
// contact shadow under the car, drawn once
export function blobShadow(w = 2.5, l = 5.4) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.filter = 'blur(11px)'; g.fillStyle = '#000'; const rr = (x, y, a, b, r) => { g.beginPath(); g.roundRect(x, y, a, b, r); g.fill(); };
  g.globalAlpha = .92; rr(22, 26, 84, 204, 22); g.globalAlpha = .7; rr(20, 44, 88, 44, 10); rr(20, 170, 88, 44, 10);
  if (!('filter' in g) || g.filter === 'none') { const q = g.createRadialGradient(64, 128, 10, 64, 128, 120); q.addColorStop(0, 'rgba(0,0,0,.9)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.clearRect(0, 0, 128, 256); g.fillStyle = q; g.fillRect(0, 0, 128, 256); }
  const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .95 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m;
}
export function studio(renderer, scene) {
  const group = new THREE.Group(), env = studioEnv(renderer);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshBasicMaterial({ map: floorTex(), toneMapped: false }));
  floor.rotation.x = -Math.PI / 2; group.add(floor);
  const sh = blobShadow(); sh.position.set(0, .004, 1.39); group.add(sh);
  scene.background = new THREE.Color('#17181a'); scene.environment = env; scene.environmentIntensity = 1;
  scene.add(group);
  return { group, env, floor };
}
