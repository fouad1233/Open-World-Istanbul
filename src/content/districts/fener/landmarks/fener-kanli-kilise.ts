import type { LandmarkBuilder } from '@contracts';
import { byzantineApse, byzantineDrum, cross, precinctWall } from '@kit/church/index.ts';

/** St Mary of the Mongols: the small oxblood-red church with one drum dome behind a red yard wall; way w261825033. Door -Z. */
const RED = '#9e3b30';

export default {
  build(b) {
    b.mat('plaster', RED).box(11, 7, 11, { z: 1 }).collideBox(11, 7, 11, { z: 1 });
    b.mat('roof-tile').roof('gable', 11, 11, 2, { y: 7, z: 1, overhang: 0.35 });
    b.at(0, 7, 1, () => byzantineDrum(b, { r: 3, h: 4, roof: 'tile' }));
    b.at({ z: 6.5, ry: Math.PI }, () => byzantineApse(b, { r: 2.4, h: 6 }));
    b.mat('wood-dark').box(1.6, 2.7, 0.2, { z: -4.55 });
    b.mat('plaster', RED).box(0.5, 2.4, 0.5, { y: 6.9, z: -4.3 });
    b.at(0, 9.3, -4.3, () => cross(b, 1.2, {}));
    b.at(0, 0, -8, () => precinctWall(b, { length: 17, open: true, surface: ['plaster', RED] }));
  },
} satisfies LandmarkBuilder;
