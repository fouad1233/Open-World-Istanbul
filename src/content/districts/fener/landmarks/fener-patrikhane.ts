import type { LandmarkBuilder } from '@contracts';
import { parishChurch, precinctWall } from '@kit/church/index.ts';
import { rowHouse } from '@kit/houses/index.ts';

/**
 * Ecumenical Patriarchate: the plain stone basilica of St George (way w526875901) behind a walled yard, the cream
 * offices beside it and, in the middle of the front wall, the black gate that is never opened. Door side -Z.
 */
export default {
  build(b) {
    b.at(0, 0, 3, () => parishChurch(b, { width: 17, depth: 28, community: 'greek' }));
    // Front wall with the way in at the side; the middle gate stays shut.
    b.at(-6, 0, -17, () => precinctWall(b, { length: 20, gate: 0 }));
    b.at(11, 0, -17, () => precinctWall(b, { length: 14, open: true }));
    b.mat('limestone-pale').box(4.6, 4.6, 0.8, { z: -17.1 });
    b.mat('paint', '#141414').box(2.8, 3.6, 0.2, { z: -17.55 });
    if (b.detail) b.mat('gold').box(0.08, 3.5, 0.05, { z: -17.68 }).box(0.9, 0.12, 0.05, { y: 3.9, z: -17.56 });
    b.collideBox(4.6, 4.6, 0.9, { z: -17.1 });
    b.at({ x: 12.6, z: 3, ry: Math.PI / 2 }, () => {
      for (const [i, x] of [-7, 0, 7].entries()) b.at({ x }, () => rowHouse(b, { w: 7, d: 8, floors: 3, color: '#e9dcb8', brick: false, bay: i === 1 ? 'wide' : 'none', laundry: false, roof: 'tile', wear: 0.1, seed: 40 + i }));
    });
  },
} satisfies LandmarkBuilder;
