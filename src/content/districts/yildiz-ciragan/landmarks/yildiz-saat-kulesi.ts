import type { LandmarkBuilder } from '@contracts';
import { hamidiyeClockTower } from '@kit/palace/index.ts';

/** Yıldız Clock Tower (1890): the preset of the palace kit. */
export default {
  build(b) {
    hamidiyeClockTower(b, { h: 21 });
  },
} satisfies LandmarkBuilder;
