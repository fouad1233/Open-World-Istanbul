import type { LandmarkBuilder } from '@contracts';
import { parishChurch } from '@kit/church/index.ts';

/** All Saints, the small English church of Moda (1878): grey-brown stone, steep roof, a bellcote over the door (−Z). */
export default {
  build(b) {
    parishChurch(b, { width: 9, depth: 12.5, h: 5.6, surface: ['limestone', '#a99c86'] });
    b.mat('limestone', '#a99c86');
    for (const x of [-0.6, 0.6]) b.box(0.3, 3.2, 0.45, { x, y: 6.5, z: -6 });
    b.box(1.6, 0.35, 0.55, { y: 9.6, z: -6 });
    b.mat('brass', '#6b5330').cylinder(0.32, 0.5, { y: 8.6, z: -6, top: 0.12 }).box(0.08, 0.7, 0.08, { y: 9.9, z: -6 }).box(0.06, 0.6, 0.06, { y: 9.05, z: -6 }).box(0.4, 0.08, 0.08, { y: 10.3, z: -6 });
  },
} satisfies LandmarkBuilder;
