import type { LandmarkBuilder } from '@contracts';
import { Parts } from '@kit/ottoman/index.ts';
import { grandStairs, MASONRY, palaceBlock, type PalaceStorey, stoneBalustrade } from '@kit/palace/index.ts';

const CELLAR: PalaceStorey = { h: 5, window: { kind: 'arched', w: 1.4, h: 2.6 }, sill: 1, course: 0.4, rustic: true };
const HALL: PalaceStorey = { h: 6.6, window: { kind: 'arched', w: 1.7, h: 3.8 }, sill: 0.8, between: 'pilaster', order: 'corinthian', course: 1.1, grand: true };

/** Mecidiye Kiosk (1858), the last building of the palace: white Parisian pavilion on a terrace over the Bosphorus. Origin = middle, y = 0 the terrace, -Z looks to the fourth court. */
export default {
  build(b) {
    const parts = new Parts();
    b.mat('ashlar-rough', '#cfc5ae').at(0, -14, 0, () => b.solid(() => b.box(44, 9.4, 24, { z: 1, skip: 'b' })));
    parts.at(b, { x: 0, y: -5, z: 3.4 }, () => palaceBlock(b, { w: 30, d: 12, storeys: [CELLAR, HALL], stone: MASONRY.dolmabahce, front: { bays: 9 }, back: { bays: 9 }, left: { bays: 3 }, right: { bays: 3 }, crown: 'balustrade', roof: 'hip' }, parts));
    b.mat('marble', '#e4dfd3').solid(() => b.box(44, 4.6, 9, { y: -4.6, z: -6.6, skip: 'b' }));
    b.at(0, 0, -2.6, () => grandStairs(b, { w: 5, h: 0.05 }));
    for (const s of [1, -1]) b.at({ x: s * 12.6, y: -4.6, z: 12.8, ry: Math.PI }, () => stoneBalustrade(b, { length: 18.6, h: 0.95, bay: 3.2, collide: true, stone: MASONRY.dolmabahce.trim }));
    b.anchor('photo.1', [-14, 0, -9], Math.PI * 0.8);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
