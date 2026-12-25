import type { LandmarkBuilder } from '@contracts';
import { FENERBAHCE_LIGHT, lighthouse } from '@kit/waterfront/index.ts';

/** The white lighthouse on the point (1857): the preset of the waterfront kit with its keeper's house. */
export default {
  build(b) {
    lighthouse(b, FENERBAHCE_LIGHT);
    b.mat('iron-black').cylinder(0.14, 1.8, { y: 17, segments: 8 }); // pedestal of the lamp
  },
} satisfies LandmarkBuilder;
