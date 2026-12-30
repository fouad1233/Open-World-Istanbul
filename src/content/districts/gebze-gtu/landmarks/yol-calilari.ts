import type { LandmarkBuilder } from '@contracts';
import { ballBush, hedgeRow, JUNIPER } from './parts/green.ts';

/** Right side of the asphalt road: a long juniper hedge, then round bushes one after the other. Origin: at the kerb beside the hedge; -Z looks north-west along the road. */
export default {
  build(b) {
    hedgeRow(b, [[1.3, 0, 6], [1.3, 0, 0], [1.5, 0.05, -5]], 1.5, 1.25, { tints: JUNIPER, leaf: 0.24, dense: 34, seed: 41 });
    for (const [z, r, h] of [[-8.5, 0.85, 2.1], [-12, 1.1, 1.6], [-16.5, 1.15, 1.75], [-21, 0.95, 1.5], [-26, 1.2, 1.9], [9.5, 1, 1.5], [13, 0.8, 1.2]] as const) ballBush(b, { x: 1.9, y: z < -15 ? 0.1 : 0, z }, r, h, { seed: 42 });
  },
} satisfies LandmarkBuilder;
