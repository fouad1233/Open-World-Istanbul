import type { LandmarkBuilder } from '@contracts';
import { timberPier } from '@kit/waterfront/index.ts';

/** The little ferry station of Kınalıada. Sea at -Z. */
export default {
  build(b) {
    timberPier(b, { name: 'KINALIADA', w: 20, d: 12, color: '#f0e8d8', trim: '#2f5d78', sea: 3 });
    b.mat('iron-black').cylinder(0.025, 1.6, { y: 3, segments: 4 });
    b.mat('iron-black').cylinder(0.1, 9, { x: 8, z: 3, segments: 5 });
    b.mat('wood-painted', '#c8102e').box(1.8, 1.2, 0.05, { x: 8.95, y: 7.7, z: 3 });
  },
} satisfies LandmarkBuilder;
