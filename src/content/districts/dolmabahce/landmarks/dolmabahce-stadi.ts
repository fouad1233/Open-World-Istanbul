import type { LandmarkBuilder } from '@contracts';
import { stadium, STADIUMS } from '@kit/stadium/index.ts';

/** Beşiktaş's ground in the valley above the palace. Origin: centre spot; -Z = north-east (51 degrees), +X = the sea end. Pitch level = y 0. */
export default {
  build(b) {
    stadium(b, { ...STADIUMS.dolmabahce, crowd: 0.45 });
    // Steel hangers of the two screens, up to the roof ring.
    if (b.lod < 2) for (const x of [1, -1]) for (const z of [5, -5]) b.mat('steel').box(0.25, 5, 0.25, { x: x * 68.9, y: 30.5, z });
  },
} satisfies LandmarkBuilder;
