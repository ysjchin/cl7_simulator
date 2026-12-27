// Workshop equipment and street furniture, simplified from NVIDIA's SimReady assets (CC BY 4.0, see README).
// One small gzipped file, written out as base64 text because some hosts will not hand out unknown binary types.
// If it cannot be read the workshop is simply emptier; nothing else depends on it.
import * as THREE from '../../vendor/three/three.module.min.js';

let set;
export const loadProps = () => set ||= read().catch(() => null);
async function read() {
  if (!globalThis.DecompressionStream) return null; const r = await fetch(new URL('../../assets/props.txt', import.meta.url)); if (!r.ok) return null;
  const txt = atob(await r.text()), zip = new Uint8Array(txt.length); for (let i = 0; i < zip.length; i++) zip[i] = txt.charCodeAt(i);
  const buf = await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), b = new Uint8Array(buf), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), out = {}, k = new THREE.Color();
  const pal = head.c.map(([r, g, b]) => { k.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); return [k.r, k.g, k.b].map(c => .022 + c * .978); });           // (pure black would read as a hole)
  // positions and indices are stored as differences, high bytes first, because that packs tightest
  for (const [name, p] of Object.entries(head.p)) {
    let o = 4 + n + p.o; const { v, i } = p, pos = new Float32Array(v * 3), nor = new Float32Array(v * 3), col = new Float32Array(v * 3), idx = new Uint16Array(i);
    for (let a = 0; a < 3; a++) for (let j = 0, q = 0; j < v; j++) { const m = a * v + j; q = q + (b[o + m] << 8 | b[o + v * 3 + m]) & 65535; pos[j * 3 + a] = p.min[a] + q / 65535 * p.size[a]; } o += v * 6;
    for (let a = 0; a < 3; a++) for (let j = 0; j < v; j++) nor[j * 3 + a] = (b[o + a * v + j] << 24 >> 24) / 127; o += v * 3;
    for (let j = 0; j < v; j++) col.set(pal[b[o + j]], j * 3); o += v;
    for (let j = 0, q = 0; j < i; j++) idx[j] = q = q + (b[o + j] << 8 | b[o + i + j]) & 65535;
    const g = out[name] = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  return out;
}
// a copy, turned and put down: at = [x, y, z], turn in radians about the vertical
export const put = (g, at, turn = 0, s = 1) => g.clone().scale(s, s, s).rotateY(turn).translate(...at);
