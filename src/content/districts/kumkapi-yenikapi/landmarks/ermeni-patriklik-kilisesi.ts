import type { LandmarkBuilder } from '@contracts';
import { parishChurch } from '@kit/church/index.ts';

/** Surp Asdvadzadzin, the church of the Armenian Patriarchate across from it, footprint 17 x 51 m. The doors look to −Z. */
export default {
  build(b) {
    parishChurch(b, { width: 16, depth: 46, h: 10.5, community: 'armenian' });
    b.light([0, 4, -27], { color: '#ffd9a0', intensity: 100, range: 13, when: 'night' });
  },
} satisfies LandmarkBuilder;
