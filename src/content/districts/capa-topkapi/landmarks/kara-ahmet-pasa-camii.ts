import type { LandmarkBuilder } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';

/**
 * Kara Ahmet Paşa Mosque (Sinan, 1550s) by the Topkapı gate: hexagonal hall under a dome of about 12 m, one minaret on the right,
 * court of madrasa cells in front. -Z looks north-west; the origin is the middle of the complex (r7318631, 55 x 66 m).
 */
export default {
  build(b) {
    b.at({ z: 17 }, () => imperialMosque(b, {
      dome: { diameter: 12.5, height: 22, windows: 16 },
      hall: { width: 27, depth: 20 },
      semiDomes: { left: 0, right: 0 },
      court: { width: 44, depth: 40, bays: [7, 6] },
      minarets: [{ at: 'front', side: 'right', height: 37, balconies: 1 }],
      stone: 'limestone',
    }));
    b.anchor('photo.1', [0, 0, -50], Math.PI);
  },
} satisfies LandmarkBuilder;
