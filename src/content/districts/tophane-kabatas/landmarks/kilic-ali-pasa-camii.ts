import type { LandmarkBuilder } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';

/** Kılıç Ali Paşa Mosque (Sinan, 1580): dome of 12.7 m between two half domes, double portico, one minaret. Origin: middle of the hall. */
export default {
  build(b) {
    imperialMosque(b, {
      dome: { diameter: 12.7, height: 23, windows: 24 }, hall: { width: 27, depth: 22, wall: 9.35 }, semiDomes: { front: 2, back: 2 }, galleries: true,
      portico: { bays: 5, depth: 4.6, columnH: 4.8, double: true },
      minarets: [{ at: 'front', side: 'right', height: 38, radius: 1.1, balconies: 1 }],
    });
  },
} satisfies LandmarkBuilder;
