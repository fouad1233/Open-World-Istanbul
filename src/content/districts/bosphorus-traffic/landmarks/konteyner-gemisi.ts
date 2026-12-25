import type { LandmarkBuilder } from '@contracts';
import { containerShip } from '@kit/boat/index.ts';

/** A loaded container ship at anchor in the Marmara, the chain out at the bow (−Z). The water is y = 0. */
export default {
  build(b) {
    containerShip(b, { length: 180, load: b.lod === 2 ? 2 : 5, name: 'BOĞAZ EKSPRES' });
    b.mat('iron-black').cylinder(0.15, 15, { y: 6, z: -82.8, segments: 6 });   // foremast under the masthead light
    if (b.lod < 2) b.mat('iron-black').cable([1.5, 7, -88], [6, -1, -112], 1, 0.18);
  },
} satisfies LandmarkBuilder;
