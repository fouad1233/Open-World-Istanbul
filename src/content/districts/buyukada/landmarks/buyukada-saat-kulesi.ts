import type { LandmarkBuilder } from '@contracts';
import { clockTower } from '@kit/ottoman/index.ts';

/** The small clock tower of the square above the pier: everybody on the island meets here. */
export default {
  build(b) {
    clockTower(b, { h: 12, w: 2.6, storeys: 3, hour: 10.2 });
    b.anchor('photo.1', [0, 0, -12], Math.PI);
  },
} satisfies LandmarkBuilder;
