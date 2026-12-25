import type { LandmarkBuilder } from '@contracts';
import { seafrontPalace } from '@kit/palace/index.ts';
import { HAREM, PAIRS, palace } from './parts/palace.ts';

/** Sea front of the harem: same height as the state wing, fewer columns. Origin: middle of the front on the line of its recessed walls; -Z = sea (159 degrees). */
export default {
  build(b) {
    seafrontPalace(b, palace([
      { w: 10.6, bays: 2, out: 4, top: 'crest' }, { w: 21.5, bays: 6 },
      { w: 30.6, bays: 8, out: 4, storeys: PAIRS, top: 'attic' },
      { w: 22.3, bays: 6 }, { w: 8.6, bays: 2, out: 4, top: 'crest' },
    ], 42, HAREM));
  },
} satisfies LandmarkBuilder;
