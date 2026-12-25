import type { LandmarkBuilder } from '@contracts';
import { orientalTerminal } from '@kit/station/index.ts';

/** Sirkeci terminal (A. Jachmund, 1890): origin in the middle of the long building, -Z is the front to the north, tracks and canopy behind. Footprint 96 x 21 m from the map (r21063255). */
export default {
  build(b) {
    orientalTerminal(b, { name: 'SİRKECİ GARI', wing: 26, depth: 12, hall: [21, 18], canopy: true });
    b.anchor('photo.1', [0, 0, -36], Math.PI).anchor('sit.1', [-18, 0.45, -11], 0).anchor('sit.2', [18, 0.45, -11], 0);
  },
} satisfies LandmarkBuilder;
