import type { LandmarkBuilder } from '@contracts';
import { seafrontPalace } from '@kit/palace/index.ts';
import { HAREM, PAIRS, palace } from './parts/palace.ts';

/** Residence of the crown prince, today the National Palaces Painting Museum. Origin: middle of the sea front; -Z = sea (159 degrees). */
export default {
  build(b) {
    seafrontPalace(b, palace([
      { w: 14, bays: 4, out: 3, top: 'crest' }, { w: 16, bays: 4 },
      { w: 22, bays: 6, out: 4, storeys: PAIRS, top: 'attic', portico: { w: 10, columns: 4 } },
      { w: 16, bays: 4 }, { w: 14, bays: 4, out: 3, top: 'crest' },
    ], 32, HAREM));
  },
} satisfies LandmarkBuilder;
