/** Mihrimah Sultan Mosque on the sixth hill, Sinan, 1560s: one high dome, walls full of windows, a single minaret. */
import type { LandmarkBuilder } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';

export default {
  build(b) {
    imperialMosque(b, IMPERIAL_MOSQUES.mihrimahEdirnekapi);
  },
} satisfies LandmarkBuilder;
