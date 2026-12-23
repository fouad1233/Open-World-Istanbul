import type { LandmarkBuilder } from '@contracts';
import { bellTower, parishChurch } from '@kit/church/index.ts';

/** Armenian church of the Mother of God (Surp Asdvadzadzin) on the slope, 19th century. Origin: middle of the footprint, door to the west (-Z). Form from the kit, size from the map. */
export default {
  build(b) {
    b.mat('ashlar-rough').box(15, 3, 25, { y: -2.98, skip: 'b' });
    b.at(0, 0, 0.9, () => parishChurch(b, { width: 13, depth: 21, h: 8.2, community: 'armenian' }));
    b.at(4.6, 0, -11, () => bellTower(b, { h: 14.5, w: 2.4, cap: 'cone', cross: 'armenian' }));
  },
} satisfies LandmarkBuilder;
