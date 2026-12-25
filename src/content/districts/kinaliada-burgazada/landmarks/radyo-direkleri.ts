import type { LandmarkBuilder } from '@contracts';
import { mast } from '@kit/towers/index.ts';

const MASTS = [[0, 0, 42], [-22, 10, 30], [17, -14, 34], [30, 18, 24], [-12, -24, 26]] as const;

/** The transmitter masts that crown the bare hill of Kınalıada and tell you which island you are looking at. */
export default {
  build(b) {
    for (const [x, z, h] of MASTS) b.at(x, 0, z, () => {
      mast(b, { h, style: 'needle' });
      // Red and white tube: it must stay visible from the ferry.
      for (let i = 0; i < 6; i++) b.mat('wood-painted', i % 2 ? '#e8e4da' : '#b3352c').cylinder(0.45 - i * 0.04, h / 6, { y: (h / 6) * i, segments: 6 });
      b.mat('plaster', '#d6d0c2').box(5, 2.8, 4, { z: 4, skip: 'b' });
    });
  },
} satisfies LandmarkBuilder;
