import type { LandmarkBuilder, Vec3 } from '@contracts';
import { deckLine, HALIC_BRIDGE, viaduct } from '@kit/bridges/index.ts';

/**
 * Haliç Bridge of the ring road: a haunched steel box girder on tall slender piers. Deck way 46625689 of the map, which brings road and parapets;
 * origin at sea level below its middle, not turned (x east, z south).
 */
const LINE: readonly Vec3[] = [
  [-267, 18.8, 422], [-228, 20, 362], [-190, 21, 302], [-151, 21.6, 242], [-113, 21.9, 182], [-75, 22.2, 121], [-37, 22.5, 61], [0, 22.6, 0],
  [37, 22.4, -61], [74, 22.1, -121], [111, 21.9, -183], [146, 21.4, -244], [181, 19.1, -307], [216, 17.3, -369], [253, 18.9, -430],
];
const deck = deckLine(LINE, 17);

export default {
  build(b) {
    viaduct(b, deck, { ...HALIC_BRIDGE, ground: -6, railsTo: deck.length - 90 });
  },
} satisfies LandmarkBuilder;
