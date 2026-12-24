import type { LandmarkBuilder } from '@contracts';
import { squareFountain } from '@kit/ottoman/index.ts';

/** Fountain of Damat İbrahim Paşa on the pier square, 1723: a free-standing marble block with taps on every side. Origin in its middle; size estimated. */
export default {
  build(b) {
    squareFountain(b, { size: 3.6, h: 3.5, eave: 0.9 });
    b.anchor('photo.1', [0, 0, -7], Math.PI);
    b.light([0, 2.9, -2.6], { color: '#ffd8a0', intensity: 14, range: 6, when: 'night' });
  },
} satisfies LandmarkBuilder;
