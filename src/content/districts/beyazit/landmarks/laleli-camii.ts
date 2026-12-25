import type { LandmarkBuilder } from '@contracts';
import { baroqueMosque } from '@kit/ottoman/index.ts';

/** Laleli Camii (1763): Ottoman baroque on a high terrace with shops under it, dome about 12.5 m, two minarets. Entrance to −Z. */
export default {
  build(b) {
    baroqueMosque(b, {
      hall: { size: 21, wall: 14 }, dome: { r: 6.4, height: 25, windows: 20 }, facade: 'arch', turrets: { r: 1.3, h: 4 }, stone: 'limestone',
      minarets: [{ side: 'both', height: 38, radius: 0.95, balconies: 1, floors: [0.62], style: 'baroque' }], platform: 4,
    });
  },
} satisfies LandmarkBuilder;
