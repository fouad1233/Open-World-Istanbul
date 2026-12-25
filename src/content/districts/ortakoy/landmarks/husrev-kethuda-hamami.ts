import type { LandmarkBuilder } from '@contracts';
import { hammam } from '@kit/ottoman/index.ts';

/** Hüsrev Kethüda Bath, about 1565, attributed to Sinan: domed changing room, warm and hot rooms in a row. Origin in the middle of the block, door to -Z. */
export default {
  build(b) {
    b.mat('ashlar-rough').box(13.4, 1.6, 26.6, { y: -1.58, skip: 'b' });
    hammam(b, { width: 11.2 });
    if (b.lod === 2) b.mat('lead').cone(0.9, 2.9, { y: 10.8, z: -7.2, segments: 4 });   // the lantern, which the kit leaves out far away
    if (b.detail) b.sign('HÜSREV KETHÜDA HAMAMI', 2.8, 0.36, { x: 3.4, y: 2.6, z: -12.95, background: '#4a3a28', color: '#f0dfb8' });
  },
} satisfies LandmarkBuilder;
