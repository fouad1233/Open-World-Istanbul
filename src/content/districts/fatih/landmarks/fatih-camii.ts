import type { LandmarkBuilder } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';

/** Fatih Mosque (rebuilt 1771): origin in the middle of the prayer hall, the courtyard and both minarets look to -Z (north-west). Sizes from the kit preset, placed on the map outline r4277472. */
export default {
  build(b) {
    imperialMosque(b, IMPERIAL_MOSQUES.fatih);
    b.anchor('photo.1', [0, 0, -95], Math.PI).anchor('sit.1', [-32, 0.45, -50], Math.PI / 2).anchor('sit.2', [32, 0.45, -50], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
