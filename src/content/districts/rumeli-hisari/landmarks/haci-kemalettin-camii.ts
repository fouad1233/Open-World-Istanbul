import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/**
 * Hacı Kemalettin Camii: the small mosque with one minaret on the shore road below the fortress.
 * Origin: middle of the footprint w1364777728; −Z is the front, away from Mecca.
 */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 14, depth: 24, seed: 1746, style: 'tiled' });
  },
} satisfies LandmarkBuilder;
