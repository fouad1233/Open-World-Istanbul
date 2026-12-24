import type { LandmarkBuilder } from '@contracts';
import { seafrontPalace } from '@kit/palace/index.ts';
import { PAIRS, palace } from './parts/palace.ts';

/** Ceremonial Hall between state wing and harem: the tall block hides a dome 36 m high. Origin: middle of the sea front on the line of the low links; -Z = sea (159 degrees). */
export default {
  build(b) {
    seafrontPalace(b, palace([
      { w: 17.7, bays: 5 }, { w: 9, bays: 2, out: 4, storeys: PAIRS },
      {
        w: 46.4, bays: 7, out: 10.5, tall: 1.34, depth: 49, top: 'attic', portico: { w: 19, columns: 6 },
        storeys: [undefined, { between: 'pair', window: { kind: 'arched', w: 2.2, h: 5.1 } }, { between: 'pair', window: { kind: 'triple', w: 3.2, h: 4.3 } }],
      },
      { w: 8.1, bays: 2, out: 4, storeys: PAIRS }, { w: 10.5, bays: 3 },
    ], 36));
  },
} satisfies LandmarkBuilder;
