// Where you can drive, and the maps of the two real roads. A map is fetched when it is first wanted and kept.
import { route9, twisk } from './maps.js';

export const SITES = [
  { id: 'lane', name: '訓練斜路', note: '練咬合點、平路同斜路起步' },
  { id: 'highway', name: '九號幹線', note: '新界環迴公路，照真路行足 70.8 公里' },
  { id: 'touge', name: '荃錦公路', note: '荃灣上荃錦坳落石崗，照真路 11.4 公里' },
];
const files = { highway: () => import('../data/route9.js'), touge: () => import('../data/twisk.js') }, packs = {}, maps = {}, key = (id, back) => id === 'touge' && back ? 'touge-back' : id;
const pack = id => packs[id] ||= Promise.all([files[id](), import('../data/hk.js')]).catch(e => { delete packs[id]; throw e; });
export async function loadMap(id, back = false) { if (!files[id]) return null; const [M, K] = await pack(id); return maps[key(id, back)] ||= id === 'highway' ? route9(M, K) : twisk(M, K, back); }
export const mapOf = (id, back = false) => maps[key(id, back)] || null;
export const ready = (id, back) => !files[id] || !!mapOf(id, back);
