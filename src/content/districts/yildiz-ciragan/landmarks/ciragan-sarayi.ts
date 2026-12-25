import type { LandmarkBuilder } from '@contracts';
import { SEAFRONTS, seafrontPalace } from '@kit/palace/index.ts';

/** Çırağan Palace (Balyan family, 1871), 126 m along the water. Origin: middle of the sea front, which looks to −Z. */
export default {
  build(b) {
    seafrontPalace(b, { ...SEAFRONTS.ciragan, urns: 0 });
    // Marble quay with low lamps between the palace and the water.
    b.mat('marble').box(128, 0.35, 6, { y: -0.2, z: -5.5 });
    if (b.lod < 2) for (let x = -60; x <= 60; x += 12) {
      b.mat('iron-black').cylinder(0.08, 3, { x, y: 0.1, z: -7.6, segments: 6 });
      b.mat('glass-lit').sphere(0.24, { x, y: 3, z: -7.6, segments: 8 });
    }
  },
} satisfies LandmarkBuilder;
