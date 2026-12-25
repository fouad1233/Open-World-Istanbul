import type { LandmarkBuilder } from '@contracts';
import { orientalTerminal } from '@kit/station/index.ts';

/** Sirkeci terminal (A. Jachmund, 1890): origin in the middle of the long building, -Z is the front to the north, tracks and canopy behind. Footprint 96 x 21 m from the map (r21063255). */
export default {
  build(b) {
    // Paved forecourt: the map leaves this ground bare.
    b.mat('granite', '#b9b2a6').box(100, 0.1, 30, { z: -25, y: -0.04, skip: 'b' });
    if (b.lod < 2) for (let x = -46; x <= 46; x += 11.5) b.mat('granite', '#8d877e').box(0.5, 0.11, 30, { x, z: -25, y: -0.035, skip: 'b' });
    orientalTerminal(b, { name: 'SİRKECİ GARI', wing: 26, depth: 12, hall: [21, 18], canopy: true });
    b.anchor('photo.1', [0, 0, -36], Math.PI).anchor('sit.1', [-18, 0.45, -11], 0).anchor('sit.2', [18, 0.45, -11], 0);
  },
} satisfies LandmarkBuilder;
