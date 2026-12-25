import type { LandmarkBuilder } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';

/** Nuruosmaniye Camii (1755), the first baroque imperial mosque: horseshoe court, huge windowed arches. The kit preset; entrance to −Z. */
export default {
  build(b) {
    imperialMosque(b, IMPERIAL_MOSQUES.nuruosmaniye);
  },
} satisfies LandmarkBuilder;
