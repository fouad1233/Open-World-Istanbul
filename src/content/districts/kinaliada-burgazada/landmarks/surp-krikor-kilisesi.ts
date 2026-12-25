import type { LandmarkBuilder } from '@contracts';
import { bellTower, parishChurch } from '@kit/church/index.ts';

/** Armenian church Surp Krikor Lusavoriç of Kınalıada (1857). Door at -Z. */
export default {
  build(b) {
    parishChurch(b, { width: 12, depth: 18, h: 7, community: 'armenian' });
    b.at(8, 0, -7, () => bellTower(b, { h: 14, w: 2.8 }));
  },
} satisfies LandmarkBuilder;
