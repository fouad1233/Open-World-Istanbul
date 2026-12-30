import type { LandmarkBuilder, Vec3 } from '@contracts';
import { shrub } from '@kit/plants/index.ts';
import { drawProp } from '@kit/props/index.ts';
import { PAVERS, strip } from './parts/along.ts';
import { bareTree, bikeShelter, busShelter, campusLamp } from './parts/shelters.ts';
import { BAND, paving } from './parts/slabs.ts';

/**
 * Square before Computer Engineering: fields of dark washed slabs between light bands, squares inside squares before the steps, the paved path from the road, shelters, benches, bushes.
 * Everything is written in the frame of the building (front wall at z = -22.6, axis x = 0); the origin of this model lies on that axis at z = -36.
 */
const PITCH = 4.5, AXIS = -0.25, FIRST = -29.6;
/** Middle of the path with the height of the ground, from the square to the pavement. */
const PATH: readonly Vec3[] = [[-20.6, 0, -45.9], [-22, -0.01, -47.5], [-24, -0.11, -49.4], [-26, -0.26, -51.3], [-28, -0.3, -53.2], [-30, -0.35, -55.2], [-32, -0.39, -57.1], [-34, -0.47, -59], [-36, -0.56, -61], [-38.4, -0.65, -63.3]];

export default {
  build(b) {
    b.at(0, 0, 36, () => {
      const bandsX = Array.from({ length: 11 }, (_, i) => AXIS + (i - 5) * PITCH), bandsZ = [0, 1, 2, 3].map((i) => FIRST - i * PITCH);
      // Rows are counted from the outer edge: the second last one before the steps carries the figures, two fields to either side of the axis.
      paving(b, [-23.7, -46.4, 22.9, -25.9], bandsX, bandsZ, (c, r) => r === 3 && c >= 4 && c <= 7);
      paving(b, [-23.7, -25.9, -11, -22.6], [], [], () => false);
      b.mat(...BAND);
      for (const [x0, z0, x1, z1] of [[-17.6, -46.85, 23.35, -46.4], [22.9, -46.4, 23.35, -25.3], [-24.15, -44.6, -23.7, -22.6]] as const) b.quad([x0, 0.03, z1], [x1, 0.03, z1], [x1, 0.03, z0], [x0, 0.03, z0]);
      b.at(0, 0.07, 0, () => {
        b.mat(...PAVERS);
        strip(b, PATH, -2.05, 2.05);
        if (b.lod === 2) return;
        b.mat('concrete', '#9a948a');
        for (const s of [-1, 1]) strip(b, PATH, s > 0 ? 2.05 : -2.17, s > 0 ? 2.17 : -2.05, 0.035);
      });
      b.at({ x: -3.2, z: -48.8, y: -0.08, ry: Math.PI }, () => bikeShelter(b));
      b.at({ x: -40, y: -0.72, z: -54.6, ry: Math.PI / 2 }, () => busShelter(b));
      b.at({ x: -18.4, z: -48.4, y: -0.05, ry: Math.PI }, () => campusLamp(b)).at({ x: 14.5, z: -47.6, ry: Math.PI }, () => campusLamp(b));
      if (b.lod === 2) return;
      for (const x of [-16.6, -20.3]) drawProp(b, 'picnic-table', { x, z: -25.4, ry: b.random(-0.12, 0.12) });
      drawProp(b, 'bin-litter', { x: -18.5, z: -24.6 });
      b.at({ x: -8.4, z: -27, s: 0.78 }, () => shrub(b, { variant: 0 })).at({ x: 11.4, z: -26.6, s: 0.75 }, () => shrub(b, { variant: 0 })).at({ x: 12.6, z: -26.3, s: 0.8 }, () => shrub(b, { variant: 2 }));
      b.collideBox(46.6, 0.2, 20.5, { x: -0.4, y: -0.17, z: -36.1 });
      b.collideCylinder(0.8, 1.2, { x: -8.4, z: -27 }).collideCylinder(0.8, 1.2, { x: 11.4, z: -26.6 });
      for (const [x, z, h] of [[10.3, -26.8, 3], [-17.7, -23.9, 3.6], [-21.6, -24.2, 3.3], [-26.2, -20.5, 5], [-26, -14.2, 5.5]] as const) b.at({ x, z, ry: x }, () => bareTree(b, h));
    });
  },
} satisfies LandmarkBuilder;
