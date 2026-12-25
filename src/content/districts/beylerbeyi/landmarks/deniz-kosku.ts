import type { LandmarkBuilder } from '@contracts';
import { tileKiosk } from '@kit/palace/index.ts';

/**
 * One of the two bathing pavilions on the palace quay (one for the men, one for the women of the court).
 * Origin: middle of the pavilion; −Z is the front towards the water.
 */
export default {
  build(b) {
    tileKiosk(b, { plan: 'rect', w: 8.5, d: 7, terrace: 0.7, gallery: false, tiles: false });
  },
} satisfies LandmarkBuilder;
