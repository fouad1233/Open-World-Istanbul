import type { LandmarkBuilder } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';

/**
 * Süleymaniye Mosque (Sinan, 1557). Origin: middle of the prayer hall on the level of the terrace; −Z = courtyard (north-west).
 * The court is as wide as the hall: on the map all four minarets stand on two straight lines, 34.5 m from the axis.
 */
export default {
  build(b) {
    const spec = IMPERIAL_MOSQUES.suleymaniye;
    imperialMosque(b, { ...spec, court: { ...spec.court, width: 67, bays: [9, 7] } });
    b.anchor('photo.1', [30, 0, -112], Math.PI * 0.92).anchor('photo.2', [62, 0, 20], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
