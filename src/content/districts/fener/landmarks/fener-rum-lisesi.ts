import type { LandmarkBuilder } from '@contracts';
import { redBrickSchool } from '@kit/church/index.ts';

/** Phanar Greek Orthodox College: red Marseille brick, turrets and the domed tower on top of the hill; way w238243700. */
export default {
  build(b) {
    redBrickSchool(b, { width: 62, depth: 22 });
  },
} satisfies LandmarkBuilder;
