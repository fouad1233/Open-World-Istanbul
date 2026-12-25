import type { LandmarkBuilder } from '@contracts';
import { baroqueMosque } from '@kit/ottoman/index.ts';

/**
 * Beylerbeyi (Hamid-i Evvel) Camii, 1778, on the shore beside the pier: one dome, two slender minarets (the second from the
 * time of Mahmud II). Origin: middle of the prayer hall; −Z is the front, away from Mecca. Heights estimated from photographs.
 */
export default {
  build(b) {
    baroqueMosque(b, {
      hall: { size: 15, wall: 12 }, dome: { r: 6, height: 21.5, windows: 16 }, facade: 'arch', turrets: { r: 0.9, h: 3 },
      lodge: { width: 30, depth: 13, h: 8.5 }, minarets: [{ side: 'both', height: 32, radius: 0.75, balconies: 1, floors: [0.68] }], platform: 1,
    });
  },
} satisfies LandmarkBuilder;
