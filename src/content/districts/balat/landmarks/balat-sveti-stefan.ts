import type { LandmarkBuilder } from '@contracts';
import { ironChurch } from '@kit/church/index.ts';

/** Bulgarian St Stephen: the prefabricated cast-iron church with its 40 m tower over the door (-Z), 14 x 28 m as on way w175519383. */
export default {
  build(b) {
    ironChurch(b, { width: 14, depth: 28, towerH: 40 });
  },
} satisfies LandmarkBuilder;
