import type { LandmarkBuilder } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';

/** Sinan Paşa Mosque (Sinan, 1555): wide low prayer hall, dome of 12.6 m, court lined with cells, one minaret. Origin: middle of the hall, court to −Z. */
export default {
  build(b) {
    imperialMosque(b, {
      dome: { diameter: 12.6, height: 20.4, windows: 12 }, hall: { width: 22, depth: 17, wall: 10.5 }, aisleDomes: 3,
      court: { depth: 20, width: 30, bays: [7, 4], columnH: 3.6, wallH: 6, portalH: 8 }, stone: 'brick',
      minarets: [{ at: 'front', side: 'right', height: 33, radius: 1, balconies: 1 }],
    });
  },
} satisfies LandmarkBuilder;
