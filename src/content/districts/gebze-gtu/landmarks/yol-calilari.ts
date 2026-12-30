import type { LandmarkBuilder } from '@contracts';
import { ballBush, hedgeRow, JUNIPER } from './parts/green.ts';
import { lie } from './parts/lie.ts';

/** Right side of the asphalt road: a long juniper hedge, then round bushes one after the other. Origin: at the kerb beside the hedge; -Z looks north-west along the road. */
export default {
  build(b) {
    const y = lie('bushes');
    hedgeRow(b, [[1.3, y(0, 6), 6], [1.3, y(0, 0), 0], [1.5, y(0, -5), -5]], 1.5, 1.25, { tints: JUNIPER, leaf: 0.24, dense: 34, seed: 41 });
    for (const [z, r, h] of [[-8.5, 0.85, 1.9], [-12, 1.1, 1.6], [-16.5, 1.15, 1.75], [-21, 0.95, 1.5], [-26, 1.2, 1.9], [9.5, 1, 1.5], [13, 0.8, 1.2]] as const) ballBush(b, { x: 1.9, y: y(0, z), z }, r, h, { seed: 42 });
  },
} satisfies LandmarkBuilder;
