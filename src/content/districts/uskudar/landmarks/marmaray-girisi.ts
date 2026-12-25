import type { LandmarkBuilder } from '@contracts';
import { metroPavilion } from '@kit/station/index.ts';

/** Glass pavilion over the stairs down to Marmaray and the M5 in the square. Origin in its middle, −Z = the way in. */
export default {
  build(b) {
    metroPavilion(b, { name: 'ÜSKÜDAR', w: 9, d: 12, h: 3.8, lines: [['B1', '#5a6066'], ['M5', '#6b3fa0']] });
    if (b.lod === 2) b.mat('iron-black').box(0.3, 2, 0.3, { y: 3.9 });
  },
} satisfies LandmarkBuilder;
