import type { LandmarkBuilder } from '@contracts';
import { campusLamp, conePost } from './parts/garden.ts';

/** End of the car park: posts across the asphalt road and the blue sign of the walk. Origin: middle of the road; -Z looks north-north-west, +X to the right of the walker. */
export default {
  build(b) {
    for (const x of [-2.2, 0, 2.2]) conePost(b, { x, z: 0 });
    campusLamp(b, { x: -4.7, z: 2.6, ry: -Math.PI / 2 });
    b.at({ x: 4.5, z: 0.6, ry: Math.PI }, () => {
      b.mat('metal-painted', '#a7acaf').cylinder(0.035, 2.5, { segments: 8 });
      b.collideCylinder(0.05, 2.2);
      if (b.lod === 2) return;
      b.mat('metal-painted', '#1d4f9c').box(1.05, 0.52, 0.03, { y: 1.98, z: -0.04 });
      if (!b.detail) return;
      const blue = { background: '#1d4f9c', color: '#ffffff' } as const;
      b.sign('YAYA YOLU', 0.68, 0.22, { x: -0.17, y: 2.26, z: -0.058, ...blue });
      b.sign('←', 0.6, 0.22, { x: -0.17, y: 2.02, z: -0.058, ...blue });
      // White triangle with somebody on foot.
      b.mat('plastic', '#f1f1ee').polygon([[0.49, 2.05, -0.058], [0.33, 2.42, -0.058], [0.17, 2.05, -0.058]]);
      b.mat('plastic', '#15171a').box(0.045, 0.13, 0.004, { x: 0.33, y: 2.14, z: -0.062 }).box(0.02, 0.09, 0.004, { x: 0.35, y: 2.065, z: -0.062 }).box(0.02, 0.09, 0.004, { x: 0.305, y: 2.065, z: -0.062 }).sphere(0.022, { x: 0.33, y: 2.29, z: -0.06, segments: 8 });
    });
  },
} satisfies LandmarkBuilder;
