import type { LandmarkBuilder } from '@contracts';
import { timberInstitution } from '@kit/church/index.ts';

/** Prinkipo Greek Orphanage (1899) on İsa Tepesi: the largest timber building of Europe, weathered and half blind. */
export default {
  build(b) {
    timberInstitution(b, { width: 100, depth: 28, floors: 5, decay: 0.55 });
  },
} satisfies LandmarkBuilder;
