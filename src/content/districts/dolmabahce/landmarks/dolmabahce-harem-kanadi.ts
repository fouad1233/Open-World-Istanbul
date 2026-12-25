import type { LandmarkBuilder } from '@contracts';
import { seafrontPalace } from '@kit/palace/index.ts';
import { HAREM, palace } from './parts/palace.ts';

/** The long wing of the harem that runs inland: rooms of the sultan's mother, the princes and the ladies. Origin: middle of the garden front; -Z = harem garden (249 degrees). */
export default {
  build(b) {
    seafrontPalace(b, palace([
      { w: 14.5, bays: 4, out: 3, top: 'crest' }, { w: 22, bays: 6 }, { w: 20, bays: 5, out: 3, top: 'pediment' }, { w: 22, bays: 6 }, { w: 14.5, bays: 4, out: 3, top: 'crest' },
    ], 34, HAREM));
  },
} satisfies LandmarkBuilder;
