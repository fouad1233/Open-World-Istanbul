import type { LandmarkBuilder } from '@contracts';
import { tvTower } from '@kit/towers/index.ts';

/** Çamlıca television and radio tower (2021), 369 m above its hill. Origin: middle of the foot; the tower kit has the measurements. */
export default {
  build(b) {
    tvTower(b, { body: 201, mast: 168 });
    // Paved forecourt of the visitor entrance.
    b.mat('paving-slab').box(46, 0.3, 46, { y: -0.2 });
  },
} satisfies LandmarkBuilder;
