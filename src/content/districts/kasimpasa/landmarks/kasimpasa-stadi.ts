import type { LandmarkBuilder } from '@contracts';
import { stadium } from '@kit/stadium/index.ts';

/** Kasımpaşa's ground in navy and white, squeezed in at the foot of the hill. The kit's bowl at three quarters of its size; long side along x. */
export default {
  build(b) {
    b.at({ s: 0.72 }, () => stadium(b, { capacity: 7000, tiers: 1, roof: 'truss', facade: 'fins', colours: ['#14275a', '#f1f2ee'], pattern: 'blocks', crowd: 0.4, name: 'KASIMPAŞA STADI', corner: 10 }));
    // Floodlight masts at the corners: what one sees of the ground from the hills.
    for (const x of [-52, 52]) for (const z of [-33, 33]) {
      b.mat('steel').cylinder(0.45, 26, { x, z, segments: 8 }).collideCylinder(0.5, 26, { x, z });
      b.mat('glass', '#fff3d0').box(3.6, 1.8, 0.4, { x, y: 25.6, z });
    }
  },
} satisfies LandmarkBuilder;
