import type { LandmarkBuilder } from '@contracts';
import { synagogue } from '@kit/church/index.ts';

/** Ahrida synagogue: low old masonry hall with tall windows and a tiled roof, footprint of way w175520628. */
export default {
  build(b) {
    synagogue(b, { w: 17, depth: 26, style: 'old' });
  },
} satisfies LandmarkBuilder;
