import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/** Defterdar İbrahim Paşa Mosque, 1661: small, tiled, right at the cape that carries its name. Origin: middle of the footprint, entrance to the north-west (-Z). */
export default {
  build(b) {
    b.mat('ashlar-rough').box(14.6, 2.2, 14.6, { y: -2.18, skip: 'b' });
    neighbourhoodMosque(b, { width: 14.4, depth: 14.4, seed: 1661, style: 'tiled' });
  },
} satisfies LandmarkBuilder;
