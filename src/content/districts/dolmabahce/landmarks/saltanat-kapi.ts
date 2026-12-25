import type { LandmarkBuilder } from '@contracts';
import { palaceGate } from '@kit/palace/index.ts';

/** Sultan's Gate on Dolmabahçe Street, opened only for the sultan. Origin: middle of the passage; -Z = street (340 degrees). */
export default {
  build(b) {
    palaceGate(b, { style: 'sultan', w: 5, h: 8.4, wings: 9 });
    if (b.lod === 2) b.mat('limestone-pale').box(5, 2.4, 2.4, { y: 15.2 });
    b.anchor('photo.1', [0, 0, -15], Math.PI);
  },
} satisfies LandmarkBuilder;
