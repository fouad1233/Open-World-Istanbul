import type { LandmarkBuilder } from '@contracts';
import { tanker } from '@kit/boat/index.ts';

/** A tanker waiting at anchor for its turn through the strait, the anchor chain out at the bow (−Z). The water is y = 0. */
export default {
  build(b) {
    tanker(b, { length: 150, name: 'MARMARA YILDIZI' });
    b.mat('iron-black').box(26.2, 0.15, 0.3, { y: 20.5, z: 54 });   // the bridge wings that carry the side lights
    if (b.lod < 2) b.mat('iron-black').cable([1.5, 6, -73], [6, -1, -96], 1, 0.16);
  },
} satisfies LandmarkBuilder;
