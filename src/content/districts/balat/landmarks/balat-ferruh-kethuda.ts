import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/** Ferruh Kethüda (Sinan, 1562): a low stone mosque with a tiled roof and one minaret; way w498785039. */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 24, depth: 26, seed: 1562, style: 'tiled' });
  },
} satisfies LandmarkBuilder;
