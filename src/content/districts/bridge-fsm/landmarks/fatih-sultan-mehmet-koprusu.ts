import type { LandmarkBuilder, Vec3 } from '@contracts';
import { deckLine, FATIH_BRIDGE, gantry, suspensionBridge } from '@kit/bridges/index.ts';
import { lightShow } from '@kit/bridges/light-show.ts';

/**
 * Fatih Sultan Mehmet Bridge (1988): main span 1,090 m, upright towers on the hillsides, road about 65 m above the water.
 * Origin: sea level near the middle of the span; the model is not turned (x east, z south). The deck is the mean of the
 * carriageways 23235398 and 124696545 of the road graph, from the European end.
 */
const LINE: readonly Vec3[] = [
  [-582, 66.72, 23.7], [-552, 65.92, 21.9], [-505, 65.0, 19.0], [-457, 64.93, 16.1], [-381, 65.49, 11.5], [-314, 65.99, 7.5],
  [-200, 66.43, 0.6], [-76, 66.82, -6.9], [19, 66.92, -12.6], [110, 66.7, -18.1], [209, 66.45, -24.1], [304, 66.01, -29.8],
  [390, 65.47, -35.0], [447, 65.1, -38.4], [506, 64.29, -42.0], [577, 62.47, -46.3],
];
const deck = deckLine(LINE, 33.8);
/** Station of the European tower on the deck. */
const FIRST = 29.6;

export default {
  build(b) {
    suspensionBridge(b, deck, {
      ...FATIH_BRIDGE, start: FIRST, feet: [54, 56], ground: 52, furniture: true,
      // From near `live` brings strips whose colours run.
      ...(b.lod === 0 ? { glow: [] } : {}),
    });
    if (b.lod === 2) return;
    gantry(b, deck, { s: FIRST + 60, signs: [{ text: 'ASYA', x: 6, w: 4.5 }, { text: 'Ankara  Kavacık', x: -6, w: 7 }] });
    gantry(b, deck, { s: FIRST + 1030, signs: [{ text: 'AVRUPA', x: -6, w: 4.5 }, { text: 'Edirne  Maslak', x: 6, w: 7 }] });
  },
  live: (_ctx, site) => {
    const glow = site.node('glow');
    return glow ? lightShow(glow, 'calm') : { dispose: () => {} };
  },
} satisfies LandmarkBuilder;
