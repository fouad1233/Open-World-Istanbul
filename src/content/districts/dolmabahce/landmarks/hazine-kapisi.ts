import type { LandmarkBuilder } from '@contracts';
import { palaceGate } from '@kit/palace/index.ts';

/** Treasury Gate, today the visitors' entrance. Origin: middle of the passage; -Z = clock tower (250 degrees). */
export default {
  build(b) {
    palaceGate(b, { style: 'treasury', wings: 9, open: 1.3 });
    // The kit leaves a gap under the urns of the end piers; from afar the crown is a plain block.
    for (const x of [1, -1]) b.mat('limestone-pale').box(0.9, 0.5, 0.9, { x: x * 13.26, y: 5.6, z: -4.79 });
    if (b.lod === 2) b.box(5, 2.2, 2.4, { y: 13 });
    b.anchor('photo.1', [0, 0, -14], Math.PI);
  },
} satisfies LandmarkBuilder;
