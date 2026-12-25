import type { LandmarkBuilder } from '@contracts';
import { graveyard, tomb } from '@kit/ottoman/index.ts';

/** Tombs behind the qibla wall: Mehmed II (origin, w331191334) and Gülbahar Hatun (w331191335) with old gravestones between them. -Z looks north-west to the mosque. */
export default {
  build(b) {
    tomb(b, { sides: 8, r: 6.8, portico: true, style: 'baroque' });
    b.at({ x: -20.7, z: -4.4 }, () => tomb(b, { sides: 8, r: 6, portico: true }));
    b.at({ x: -10.4, z: 4 }, () => graveyard(b, { width: 7, depth: 9 }));
    b.anchor('photo.1', [3, 0, -16], Math.PI);
  },
} satisfies LandmarkBuilder;
