import type { LandmarkBuilder } from '@contracts';
import { timberInstitution } from '@kit/church/index.ts';

/** The abandoned sanatorium in the pines above Çam Limanı (1924): long white wings, broken windows. */
export default {
  build(b) {
    timberInstitution(b, { width: 110, depth: 22, floors: 3, decay: 0.9, wall: ['plaster-worn', '#d8d3c4'] });
  },
} satisfies LandmarkBuilder;
