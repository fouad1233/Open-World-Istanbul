import type { LandmarkBuilder } from '@contracts';
import { rectPlan } from '@kit/houses/index.ts';
import { library, Parts, wallFountain } from '@kit/ottoman/index.ts';
import { range } from './parts/range.ts';

/** Library of Ahmed III (1719): marble cross with a domed middle on a high basement, porch and double stairs. Origin = dome, -Z looks to the Audience Chamber. */
export default {
  build(b) {
    const parts = new Parts();
    library(b, { size: 9.4 }, parts);
    // Side arms with their own low domes.
    for (const s of [1, -1]) parts.at(b, { x: s * 7, y: 1.6, z: 0 }, () => range(b, parts, { plan: rectPlan(4.8, 9), h: 5.4, foot: 1.6, wall: ['marble', '#ddd6c6'], slope: 1.6, rows: [{ y: 0.8, w: 1.1, h: 1.9, every: 2.6, kind: 'grille' }, { y: 3.4, w: 0.9, h: 1.3, every: 2.6, kind: 'lattice' }] }));
    if (b.detail) b.at(3, 0, -5.05, () => wallFountain(b, { tiles: false }));
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
