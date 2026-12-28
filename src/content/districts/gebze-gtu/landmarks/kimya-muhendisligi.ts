import type { LandmarkBuilder, Vec2 } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, glaze, over, plain, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import { hut, plant } from './parts/roof.ts';
import { DARK_RED, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Chemical Engineering: white blocks that step back from the road, dark red bands between them, windows in dark red frames, a stair tower with slits.
 * Origin: middle of the footprint; -Z looks north. Plan: OpenStreetMap; faces after the drone survey of Sefercik et al. (2021), seen from the east.
 */
const PLAN: readonly Vec2[] = [[-16.6, -24.7], [-5.7, -24.7], [-5.7, -18], [0.5, -18], [0.5, -7.1], [5.6, -7.1], [5.6, -1.8], [16.6, -1.8], [16.6, 9.2], [4.7, 9.2], [4.7, 15.1], [0.8, 15.1], [0.8, 24.7], [-16.6, 24.7]];
const GLASS = { grid: [2, 1], frame: WHITE_METAL, tint: '#3b4a4a' } as const;
const framed: Dress = punched({ wall: WHITE, size: [1.5, 1.7], sill: 1, every: 5, group: 2, gap: 0.9, margin: 0.4, surround: DARK_RED, glazing: GLASS });
const bands: Dress = bays({ wall: DARK_RED, every: 2.6, pier: 0.2, piers: WHITE_METAL, from: 0.9, to: 7, slab: 1.7, slabs: DARK_RED, deep: 0.2, glazing: GLASS });
const slits: Dress = over(plain(WHITE), (f) => {
  for (const y of [1.6, 3.4, 5.6]) glaze(f, f.w * 0.55, y, f.w - 0.6, y + 0.45, -0.03, { grid: [3, 1] });
});
const tower: Dress = over(plain(WHITE), (f) => {
  for (const y of [3.2, 6.4, 9.6]) glaze(f, 0.8, y, f.w - 0.8, y + 0.5, -0.03, { grid: [6, 1] });
});

export default {
  build(b) {
    const roof = body(b, { plan: PLAN, storeys: [3.8, 3.8], parapet: 0.8, wall: plain(WHITE), coping: WHITE, short: 3, sides: { front: framed, back: framed, left: fields([7.2, plain(WHITE)], [0, framed]), right: framed }, edges: { 0: plain(WHITE), 1: plain(WHITE), 4: bands, 5: bands, 7: slits, 8: framed, 9: bands, 10: bands } });
    body(b, { plan: rect(-11.15, -21.35, 11.3, 7.2), storeys: [11.4], parapet: 0.5, wall: tower, coping: WHITE, sides: { right: over(tower, (f) => {
      f.skin(DARK_RED).block(f.w / 2 - 1.7, 0, f.w / 2 + 1.7, 3, 0.12);
      doorway(f, { w: 2.6, h: 2.5, d: 0.16, steps: 1, main: true });
    }) } });
    if (b.detail) b.at({ x: 0.84, y: 4.9, z: 19.9, ry: -Math.PI / 2 }, () => b.mat(...DARK_RED).text('KİMYA', 0.5, { depth: 0.05 }).text('MÜHENDİSLİĞİ', 0.36, { y: -0.6, depth: 0.05 }));
    hut(b, 7, 2.4, 6, { x: -4, z: 2, y: roof });
    hut(b, 4, 1.8, 4, { x: -10, z: 14, y: roof });
    plant(b, { x: -12, z: -6, y: roof }, 8, 1);
  },
} satisfies LandmarkBuilder;
