import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/** Small mosque of the quarter that goes back to Mehmed II: stone walls, tiled roof, one short minaret. The origin is the middle of the plot, -Z looks away from Mecca. */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 14.8, depth: 24, seed: 1453, style: 'tiled' });
  },
} satisfies LandmarkBuilder;
