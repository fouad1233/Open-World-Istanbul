import type { LandmarkBuilder } from '@contracts';
import { synagogue } from '@kit/church/index.ts';

/** Ashkenazi Synagogue, 1900: three high arches on Yüksek Kaldırım, the only survivor of the Austrian community's houses. Origin: middle of the footprint, -Z looks west. */
export default {
  build(b) {
    // The slope falls 2 m behind the front: the hall stands on a plinth.
    b.mat('ashlar-rough', '#b8ab92').box(6.8, 1.9, 11.3, { skip: 'b' });
    b.at(0, 1.9, 0, () => synagogue(b, { w: 6.8, depth: 11.2, style: 'ornate' }));
  },
} satisfies LandmarkBuilder;
