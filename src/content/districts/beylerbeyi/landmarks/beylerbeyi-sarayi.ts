import type { LandmarkBuilder } from '@contracts';
import { SEAFRONTS, seafrontPalace } from '@kit/palace/index.ts';

/**
 * Beylerbeyi Palace (1865, Sarkis Balyan): the white summer palace of the sultans right under the first bridge.
 * Origin: middle of the footprint w61736367; −Z is the front towards the Bosphorus.
 */
export default {
  build(b) {
    b.at({ z: -21 }, () => seafrontPalace(b, SEAFRONTS.beylerbeyi));
  },
} satisfies LandmarkBuilder;
