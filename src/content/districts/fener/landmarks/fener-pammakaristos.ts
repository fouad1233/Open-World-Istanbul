import type { LandmarkBuilder } from '@contracts';
import { byzantineChurch, BYZANTINE_CHURCHES } from '@kit/church/index.ts';

/** Pammakaristos (Fethiye): brick and stone, narthex domes and the side chapel with three small domes; way w136456159. */
export default {
  build(b) {
    byzantineChurch(b, BYZANTINE_CHURCHES.pammakaristos);
  },
} satisfies LandmarkBuilder;
