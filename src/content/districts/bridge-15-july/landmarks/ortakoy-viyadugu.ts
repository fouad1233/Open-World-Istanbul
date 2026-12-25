import type { LandmarkBuilder } from '@contracts';
import { deckLine, gantry, girder, inspectionWalkway } from '@kit/bridges/index.ts';
import { VIADUCT_LINE } from './parts/axis.ts';

/**
 * Approach viaduct over the Ortaköy valley, 840 m. The road, its parapets and the piers come from the map; here are the box girders below the slab,
 * the service walkway and the sign portals. Origin: sea level below station 420; the model is not turned.
 */
const deck = deckLine(VIADUCT_LINE, 27.4);
/** Between the two stretches the road lies on the ridge of the hill. */
const OPEN = [{ from: 14, to: 332 }, { from: 474, to: 838 }] as const;

export default {
  build(b) {
    for (const part of OPEN) {
      girder(b, deck, { ...part, kind: 'twin-box', width: 26, depth: 2.7, color: '#aeb3b1' });
      if (b.detail) inspectionWalkway(b, deck, { ...part, x: 0, y: -3.1, hang: 1.8 });
    }
    if (b.lod === 2) return;
    gantry(b, deck, { s: 560, width: 27, signs: [{ text: 'KÖPRÜ  Asya', x: 9.6, w: 5.4 }, { text: 'Üsküdar  Kadıköy', x: 3.4, w: 6 }] });
    gantry(b, deck, { s: 700, width: 27, signs: [{ text: '80', x: 10.6, kind: 'lane' }, { text: '80', x: 6.9, kind: 'lane' }, { text: '80', x: 3.2, kind: 'lane' }] });
    gantry(b, deck, { s: 640, width: 27, back: true, signs: [{ text: 'Beşiktaş  Balmumcu', x: 9.6, w: 6 }, { text: 'Mecidiyeköy  Edirne', x: 3.2, w: 6 }] });
    gantry(b, deck, { s: 170, width: 27, back: true, signs: [{ text: 'Balmumcu  ÇIKIŞ', x: 9.8, w: 5.4 }, { text: 'Edirne', x: 3.6, w: 5 }] });
  },
} satisfies LandmarkBuilder;
