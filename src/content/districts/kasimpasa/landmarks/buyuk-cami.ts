import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/mosques/neighbourhood.ts';

/** Güzelce Kasım Paşa Mosque, the "great mosque" of the quarter. Front (-Z) to the north-west, footprint from the map. */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 19, depth: 20, seed: 1533 });
  },
} satisfies LandmarkBuilder;
