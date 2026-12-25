import type { LandmarkBuilder } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';

/** Molla Çelebi (Fındıklı) Mosque (Sinan, 1562): small stone hall under a dome of 11.8 m, portico and one minaret. The hexagon of piers is not modelled. */
export default {
  build(b) {
    imperialMosque(b, {
      dome: { diameter: 11.8, height: 22, windows: 18 }, hall: { width: 18, depth: 17, wall: 9 }, semiDomes: { back: 0 },
      portico: { bays: 5, depth: 4.2, columnH: 4.2 }, minarets: [{ at: 'front', side: 'right', height: 30, radius: 0.95, balconies: 1 }],
    });
  },
} satisfies LandmarkBuilder;
