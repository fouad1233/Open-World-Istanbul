import type { LandmarkBuilder } from '@contracts';
import { timberHouse } from '@kit/houses/index.ts';

/** Pierre Loti café: the low timber coffee house on the brow of the hill, its terrace and railing towards the Golden Horn (-Z). */
export default {
  build(b) {
    b.at(0, 0, 4, () => timberHouse(b, { w: 14, d: 8, floors: 2, color: '#7a4a32', trim: '#efe6d0', overhang: 'full', wear: 0.25, seed: 1890 }));
    b.sign('PIERRE LOTI KAHVESİ', 7, 0.7, { x: 0, y: 3.3, z: -0.75 });
    // Terrace deck and the rail at the edge of the view.
    b.mat('wood-dark').box(20, 0.2, 8, { z: -4.4 }).collideBox(20, 0.2, 8, { z: -4.4 });
    b.mat('iron-black').box(20, 0.08, 0.08, { y: 1.15, z: -8.3 }).collideBox(20, 1.2, 0.1, { z: -8.3 });
    if (b.detail) for (let x = -10; x <= 10; x += 0.5) b.mat('iron-black').box(0.04, 1, 0.04, { x, y: 0.18, z: -8.3 });
    b.light([0, 3, -3], { color: '#ffc47a', intensity: 90, range: 14, when: 'night' });
    b.anchor('photo.1', [0, 0.2, -7.4], 0);
  },
} satisfies LandmarkBuilder;
