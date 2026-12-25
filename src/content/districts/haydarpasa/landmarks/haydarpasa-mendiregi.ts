import type { LandmarkBuilder } from '@contracts';

/** The Haydarpaşa breakwater: a long low mole of rubble with a concrete walk, replacing the tall block the map makes of it.
 *  Origin: middle of the mole at sea level; it runs along the X axis. Length and width from the map outline. */
const LENGTH = 606, WIDTH = 16;

export default {
  build(b) {
    b.mat('rubble-wall', '#8d877b').box(LENGTH, 2.4, WIDTH, { y: -1.2 });
    b.mat('concrete', '#b9b4a8').box(LENGTH, 0.3, 5, { y: 1.2 });
    b.collideBox(LENGTH, 2.7, WIDTH, { y: -1.2 });
    if (b.lod === 2) return;
    const count = b.lod === 0 ? 700 : 90, scale = b.lod === 0 ? 1 : 2.2;
    const rocks = Array.from({ length: count }, (_, i) => ({ x: -LENGTH / 2 + ((i + 0.5) / count) * LENGTH, y: b.random(-0.5, 0) - (scale - 1) * 1.2, z: (i % 2 ? 1 : -1) * b.random(5.5, 8.6), ry: b.random(0, 6.28), s: b.random(0.7, 1.15) * scale }));
    b.instances(rocks, (c) => c.mat('rock', '#7d786f').box(1.7, 1.2, 1.4, { taper: [0.6, 0.6] }));
  },
} satisfies LandmarkBuilder;
