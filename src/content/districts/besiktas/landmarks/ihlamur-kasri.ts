import type { LandmarkBuilder } from '@contracts';
import { gardenPavilion } from '@kit/palace/index.ts';

/** Ihlamur Pavilion, the ceremonial kiosk (Nigoğayos Balyan, 1850s): the preset of the palace kit. Origin: middle of the front line. */
export default {
  build(b) {
    gardenPavilion(b, { style: 'ihlamur' });
    if (b.lod === 2) b.mat('lead').box(3, 2.4, 3, { y: 9.4, z: 5.5 }); // the preset loses its crown far away
  },
} satisfies LandmarkBuilder;
