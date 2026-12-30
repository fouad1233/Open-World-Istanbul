import type { LandmarkBuilder } from '@contracts';
import { campusLamp, roundLid } from './parts/garden.ts';
import { ballBush } from './parts/green.ts';
import { wheelieBin } from './parts/outside.ts';

/** Kerb before the architecture faculty: a brown bin with a hood, two green ones, the lamp and a round bush behind. Origin: at the kerb; -Z looks to the road. */
export default {
  build(b) {
    wheelieBin(b, { x: -0.5, z: 0.7 }), wheelieBin(b, { x: -1.15, z: 0.7 }, '#1f4a3a');
    b.at({ x: 0.75, z: 0.75 }, () => {
      b.mat('plastic', '#8a6248').box(0.72, 1.02, 0.66, { taper: 0.94 }).at({ y: 1 }, () => roundLid(b, 0.7, 0.66));
      b.collideBox(0.72, 1.2, 0.66);
    });
    campusLamp(b, { x: -4.4, z: 0.4 });
    ballBush(b, { x: -2.4, z: 2.7 }, 1.35, 2.1, { tints: ['#2f4f2a', '#3b5f33', '#28452a'], seed: 31 });
  },
} satisfies LandmarkBuilder;
