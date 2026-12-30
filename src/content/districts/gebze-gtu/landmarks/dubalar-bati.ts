import type { LandmarkBuilder } from '@contracts';
import { conePost } from './parts/garden.ts';

/** Posts across the paved road beside the stationer. Origin: middle of the road; -Z looks west. */
export default {
  build(b) {
    for (const x of [-2.55, -0.85, 0.85, 2.55]) conePost(b, { x, z: 0 });
  },
} satisfies LandmarkBuilder;
