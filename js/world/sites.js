// Where you can drive. Layouts only; js/world/scene.js turns them into something to look at.
import { Road } from './road.js';

// a closed line made of straights and arcs, heading in degrees clockwise from north
function trace(parts, step = 30) {
  let x = 0, z = 0, h = 0, y = 0; const out = [];
  for (const [len, turn, rise = 0] of parts) {
    const n = Math.max(1, Math.round(len / step)), dh = turn * Math.PI / 180 / n, dl = len / n;
    for (let i = 0; i < n; i++) { out.push([x, z, y]); x += Math.sin(h + dh / 2) * dl; z -= Math.cos(h + dh / 2) * dl; y += rise / n; h += dh; }
  }
  return out;
}

export const SITES = [
  { id: 'lane', name: '訓練斜路', note: '練咬合點、平路同斜路起步', time: 'day' },
  { id: 'highway', name: '高速公路', note: '0–100、0–400、煞停距離', time: 'dusk' },
  { id: 'touge', name: '山路', note: '封閉山道，計圈速', time: 'day' },
];

const TOUGE = [
  [0, 0, 20], [0, -80, 22], [14, -150, 25], [62, -196, 28], [122, -196, 31], [160, -150, 34], [164, -90, 37], [196, -40, 40], [252, -30, 43], [296, -66, 46],
  [306, -128, 49], [290, -190, 52], [304, -248, 55], [350, -280, 58], [398, -268, 60], [412, -222, 62], [392, -176, 65], [384, -120, 68], [408, -64, 71], [458, -34, 74],
  [512, -50, 76], [540, -100, 78], [532, -160, 80], [548, -222, 81], [596, -262, 81], [650, -250, 79], [676, -204, 76], [660, -152, 72], [628, -110, 68], [630, -58, 64],
  [672, -22, 60], [700, 30, 56], [682, 88, 52], [628, 112, 49], [566, 98, 46], [512, 112, 43], [470, 158, 40], [414, 184, 37], [352, 168, 35], [306, 122, 33],
  [254, 96, 31], [198, 112, 29], [152, 152, 27], [96, 160, 25], [44, 130, 22], [12, 80, 20.5],
];

export function makeRoad(id) {
  if (id === 'touge') return new Road({ points: TOUGE, left: 3.7, right: 3.7 });
  if (id === 'highway') return new Road({ points: trace([[1400, 0, 6], [900, 0, -4], [1020, 180, 2], [1300, 0, -5], [1000, 0, 5], [1020, 180, -4]]), left: 8.1, right: 6.9, ds: 4, bankMax: .05 });
  return null;
}
export const LANE = { period: 60, half: 4.6 };                          // the training street repeats every 60 m
