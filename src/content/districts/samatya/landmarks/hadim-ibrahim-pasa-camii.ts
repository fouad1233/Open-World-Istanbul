import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/** Hadım İbrahim Paşa Mosque (Sinan, 1551) at Silivrikapı: one dome, one minaret. -Z looks north-west (w308038550, 21 x 20 m). */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 20, depth: 19, seed: 5, style: 'old' });
    b.anchor('photo.1', [0, 0, -30], Math.PI);
  },
} satisfies LandmarkBuilder;
