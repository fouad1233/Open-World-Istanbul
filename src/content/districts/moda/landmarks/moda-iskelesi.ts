import type { LandmarkBuilder } from '@contracts';
import { MODA_PIER, ottomanPier } from '@kit/waterfront/index.ts';

/** The tiled pier of Moda (1917): the preset of the waterfront kit; the sea is at −Z, the door to the causeway at +Z. */
export default {
  build(b) {
    ottomanPier(b, MODA_PIER);
    if (b.lod === 2) b.mat('lead').box(0.6, 1.6, 0.6, { y: 5.8 }); // the crest, so that the outline keeps its height
  },
} satisfies LandmarkBuilder;
