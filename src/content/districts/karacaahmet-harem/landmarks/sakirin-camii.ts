import type { LandmarkBuilder } from '@contracts';
import { modernMosque } from '@kit/ottoman/mosques/modern.ts';

/** Şakirin Mosque (2009): a metal shell dome over walls of glass with two slim minarets. Origin: middle of the plot; −Z is the court. */
export default {
  build(b) {
    if (b.lod < 2) { modernMosque(b, { width: 30, depth: 38, kind: 'shell' }); return; }
    // Own skyline: the far level of the kit has flat triangles.
    b.mat('glass-dark').box(28, 6, 30);
    b.mat('lead', '#b9bfc2').dome(15, { y: 6, rise: 9, segments: 10 });
    b.mat('limestone-pale');
    for (const x of [-17, 17]) { b.cylinder(0.9, 37, { x, z: -16, segments: 5 }); b.cone(1, 5, { x, z: -16, y: 37, segments: 5 }); }
  },
} satisfies LandmarkBuilder;
