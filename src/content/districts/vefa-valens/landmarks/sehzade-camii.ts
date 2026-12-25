import type { LandmarkBuilder } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';

/** Şehzade Mosque (Sinan, 1548): four half domes round the dome, two fluted minarets at the court. Origin in the middle of the hall, -Z looks north-west; placed on the map outline r7656706. */
export default {
  build(b) {
    imperialMosque(b, IMPERIAL_MOSQUES.sehzade);
    b.anchor('photo.1', [0, 0, -85], Math.PI).anchor('sit.1', [-27, 0.45, -42], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
