import type { LandmarkBuilder } from '@contracts';
import { neoByzantineChurch } from '@kit/church/index.ts';

/** Ayios Ioannis Prodromos (1899): the great dome you see from the ferry as it comes in to Burgazada. Door at -Z. */
export default {
  build(b) {
    neoByzantineChurch(b, { width: 18, depth: 27, domeR: 5 });
  },
} satisfies LandmarkBuilder;
