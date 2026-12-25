import type { LandmarkBuilder } from '@contracts';
import { teaGarden } from '@kit/waterfront/index.ts';

/** Kalpazankaya: tables on the rocks facing the sunset. The sea is at -Z. */
export default {
  build(b) {
    teaGarden(b, { w: 20, d: 14, trees: 3, parasols: false, bulbs: true, kiosk: true, name: 'KALPAZANKAYA' });
    b.mat('iron-black').cylinder(0.04, 2.3, { x: 7, z: 4.2, segments: 4 });
    b.cylinder(0.08, 15, { x: -9, z: 5, segments: 5 });
    b.mat('wood-painted', '#c8102e').box(1.6, 1.1, 0.05, { x: -8.15, y: 13.8, z: 5 });
  },
} satisfies LandmarkBuilder;
