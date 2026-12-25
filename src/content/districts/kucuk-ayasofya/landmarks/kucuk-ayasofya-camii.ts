import type { LandmarkBuilder } from '@contracts';
import { BYZANTINE_CHURCHES, byzantineChurch } from '@kit/church/index.ts';

/** Saints Sergius and Bacchus, built about 530, a mosque since the 1500s. Origin: middle of the footprint; the porch looks to −Z (west). */
export default {
  build(b) {
    byzantineChurch(b, BYZANTINE_CHURCHES.littleHagiaSophia);
    b.light([0, 4, -16], { color: '#ffd9a0', intensity: 120, range: 14, when: 'night' });
  },
} satisfies LandmarkBuilder;
