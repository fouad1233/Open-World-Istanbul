import type { LandmarkBuilder } from '@contracts';
import { squareFountain } from '@kit/ottoman/index.ts';

/** Fountain of Ahmed III, 1728, before the Imperial Gate. Origin: the middle; about 10 m wide without its eaves, the taps look to −Z. Size from the map. */
export default {
  build(b) {
    b.mat('marble-grey').box(15.4, 1.2, 15.4, { y: -1, skip: 'b' }).box(16.4, 1, 16.4, { y: -1, skip: 'b' });
    b.at(0, 0.2, 0, () => squareFountain(b, { size: 10.4, h: 7.2, eave: 2.7 }));
    b.collideBox(16.4, 0.2, 16.4);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; b.anchor(`sit.${k + 1}`, [-7.4 * Math.sin(a) - 3 * Math.cos(a), 0.2, -7.4 * Math.cos(a) + 3 * Math.sin(a)], a); }
    b.anchor('photo.1', [-16, 0, -18], -Math.PI * 0.77);
  },
} satisfies LandmarkBuilder;
