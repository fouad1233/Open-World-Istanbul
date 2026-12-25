import type { LandmarkBuilder } from '@contracts';
import { hammam } from '@kit/ottoman/index.ts';

/** The bath of the Kılıç Ali Paşa complex: the Ottoman kit's hammam, 28 m long. */
export default {
  build(b) {
    hammam(b, { width: 12 });
    if (b.lod === 2) b.mat('lead').cylinder(0.3, 3.6, { y: 11.2, z: 8.2, segments: 4 }); // finial of the great dome
  },
} satisfies LandmarkBuilder;
