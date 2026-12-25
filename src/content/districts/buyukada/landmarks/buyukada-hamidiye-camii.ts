import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/** Hamidiye Mosque (1893), the small mosque of Sultan Abdülhamid on the island. Entrance at -Z. */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 10, depth: 14, seed: 'buyukada-hamidiye' });
  },
} satisfies LandmarkBuilder;
