import type { LandmarkBuilder } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';

/** Sultanahmet Mosque from the measurements of the kit. Origin: middle of the prayer hall; −Z = towards the courtyard. */
export default {
  build(b) {
    imperialMosque(b, IMPERIAL_MOSQUES.sultanahmet);
  },
} satisfies LandmarkBuilder;
