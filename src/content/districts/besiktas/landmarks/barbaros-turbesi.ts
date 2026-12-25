import type { LandmarkBuilder } from '@contracts';
import { tomb } from '@kit/ottoman/index.ts';

/** Tomb of Barbaros Hayreddin Pasha (Sinan, 1541): plain octagon under a lead dome. Door to −Z. */
export default {
  build(b) {
    tomb(b, { sides: 8, r: 5.2 });
  },
} satisfies LandmarkBuilder;
