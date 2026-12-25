import type { LandmarkBuilder } from '@contracts';
import { waterTerminal } from '@kit/station/haydarpasa.ts';

/** Haydarpaşa terminal (1908, Ritter and Cuno): U-shaped sandstone palace on the water, the long leg on the south-east side.
 *  Origin: middle of the sea front block; −Z faces the sea (south-west). Sizes fitted to the map footprint. */
export default {
  build(b) {
    waterTerminal(b, { length: 70, depth: 20, wings: [28, 62] });
  },
} satisfies LandmarkBuilder;
