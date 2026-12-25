import type { LandmarkBuilder } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';

/** Yavuz Selim Mosque (1522): one broad dome of 24.5 m on a square hall, a court in front and one minaret at each side. */
export default {
  build(b) {
    imperialMosque(b, {
      dome: { diameter: 24.5, height: 32.5, windows: 24 },
      hall: { width: 30, depth: 30 },
      court: { depth: 32, bays: [7, 7] },
      portico: { bays: 7 },
      minarets: [{ at: 'front', side: 'both', height: 48, balconies: 1 }],
    });
  },
} satisfies LandmarkBuilder;
