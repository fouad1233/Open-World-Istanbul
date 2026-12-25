import type { LandmarkBuilder } from '@contracts';
import { squareFountain } from '@kit/ottoman/index.ts';

/** III. Ahmed Çeşmesi by the landing stage, 1728–29: four marble faces under broad eaves. Origin in its middle, −Z = 307°. */
export default {
  build(b) {
    b.mat('marble-grey').box(12, 0.25, 12, { y: 0, bevel: 0.05 });
    b.at(0, 0.25, 0, () => squareFountain(b, { size: 7.6, h: 5.8, eave: 1.9 }));
    for (const x of [-4, 4]) for (const z of [-4, 4]) b.anchor(`sit.${x > 0 ? 1 : 3}${z > 0 ? 1 : 2}`, [x, 0.25, z], Math.atan2(-x, -z));
    b.anchor('photo.1', [0, 0, -16], Math.PI);
  },
} satisfies LandmarkBuilder;
