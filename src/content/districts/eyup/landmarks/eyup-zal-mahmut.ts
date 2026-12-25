import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/** Zal Mahmut Paşa (Sinan, about 1590): a tall stone hall under one dome with one minaret; way w331247663. */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 24, depth: 26, seed: 1590, style: 'old' });
  },
} satisfies LandmarkBuilder;
