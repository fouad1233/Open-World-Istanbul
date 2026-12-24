import type { LandmarkBuilder } from '@contracts';
import { withParts } from '@kit/ottoman/index.ts';
import { MASONRY, palaceBlock } from '@kit/palace/index.ts';
import { OFFICE } from './parts/palace.ts';

/** Furnishing Office: three blocks that climb the slope behind the Treasury Gate. Origin: middle of the map outline; -Z = 159 degrees, y = 0 is the lowest court. */
const BLOCKS = [{ x: 14.8, z: -9.2, w: 20.6, d: 28.6, y: 0 }, { x: -7.5, z: 3, w: 24, d: 12, y: 0 }, { x: -24, z: 17.5, w: 16.6, d: 18, y: 3 }];

export default {
  build(b) {
    withParts(b, undefined, (parts) => {
      for (const { x, y, z, w, d } of BLOCKS) parts.at(b, { x, y, z }, () => palaceBlock(b, { w, d, storeys: OFFICE, stone: MASONRY.dolmabahce, back: { bays: Math.round(w / 3.6) }, crown: 'balustrade', crownHeight: 1, urns: 1, roofHeight: 2.4 }, parts));
    });
  },
} satisfies LandmarkBuilder;
