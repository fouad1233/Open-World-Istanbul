import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, over, plain, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { hut, plant, solar } from './parts/roof.ts';
import { SLAB, WHITE } from './parts/skins.ts';

/**
 * Faculty of Business: dark glass between close white fins, a bronze row of windows hanging out under the roof, white corners, two courtyards.
 * Origin: middle of the footprint; -Z looks south to the railway. Plan: OpenStreetMap; faces after the official campus map (no photograph found).
 */
const BRONZE: Skin = ['metal-painted', '#8a6436'];
const strips = (every: number, piers: Skin): Dress => bays({ wall: SLAB, every, pier: 0.34, piers, from: 0.6, to: 10.6, deep: 0.9, slab: 0.5, slabs: ['metal-painted', '#30363b'], glazing: { grid: [2, 2], tint: '#2a3339' } });
const cornice: Dress = (f) => {
  f.skin(BRONZE).block(-0.5, 10.7, f.w + 0.5, 13.7, 0.9);
  const n = Math.round(f.w / 2.7), step = f.w / n;
  if (f.b.lod === 2) return void (f.b.mat('window', '#39454c'), f.rect(0.2, 11.2, f.w - 0.2, 13.2, 0.95));
  for (let i = 0; i < n; i++) {
    f.b.mat('window', '#39454c');
    f.rect(step * i + 0.25, 11.2, step * (i + 1) - 0.25, 13.2, 0.93);
    if (f.b.detail) f.skin(BRONZE).frame(step * i + 0.25, 11.2, step * (i + 1) - 0.25, 13.2, 0.12, 1.02, 0.9);
  }
};
const door: Dress = (f) => {
  f.skin(BRONZE).block(f.w / 2 - 5, 3.6, f.w / 2 + 5, 4, 3);
  doorway(f, { w: 6, h: 2.8, d: 0.1, steps: 2, name: 'İŞLETME FAKÜLTESİ', letters: [0.6, 4.15, 2.2], ink: BRONZE, main: true });
};

export default {
  build(b) {
    const side: Dress = fields([5, plain(SLAB)], [0, strips(2.6, BRONZE)], [3, plain(SLAB)]);
    const roof = body(b, {
      plan: rect(0, 0, 76.2, 43.2), courts: [rect(-22, 0.2, 11.8, 21.9), rect(22.4, -3, 11.8, 21.9)], raised: 0.3, storeys: [3.6, 3.5, 3.5, 3.4], parapet: 1, wall: plain(SLAB), coping: WHITE,
      sides: { front: over(fields([6, plain(SLAB)], [0, over(strips(2.13, WHITE), cornice)], [6, plain(SLAB)]), door), left: side, right: side, back: punched({ wall: SLAB, size: [2.2, 1.7], sill: 1, every: 3.8, margin: 3, glazing: { grid: [2, 1] } }) },
      court: punched({ wall: WHITE, size: [1.6, 1.7], sill: 1, every: 2.9, glazing: { grid: [1, 1] } }),
    });
    b.mat(...WHITE).box(24, 2.4, 9, { x: 0, y: roof, z: -8, skip: 'b' }).box(10, 3.2, 22, { x: 0, y: roof, z: 4, skip: 'b' });
    for (const [x, z, w, d] of [[-24, -16, 24, 8], [24, -17.4, 24, 6], [-34, 2, 6, 30], [34, 2, 6, 30], [0, 18, 40, 4]] as const) solar(b, w, d, { x, y: roof, z });
    hut(b, 5, 2.6, 5, { x: -12, z: 16, y: roof });
    plant(b, { x: 13, z: 14, y: roof }, 8, 1);
  },
} satisfies LandmarkBuilder;
