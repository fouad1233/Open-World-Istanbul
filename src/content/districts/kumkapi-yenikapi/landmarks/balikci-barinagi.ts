import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** A small wooden boat, bow to −Z, the water at y = 0. Far cheaper than the kit's walkable ones, so that a whole harbour fits. */
function smallBoat(b: ModelBuilderApi, stripe: string, l: number): void {
  const w = l * 0.16, side = w * Math.SQRT2;
  b.mat('paint', stripe).box(w * 2, 1.5, l * 0.66, { y: -0.2, z: l * 0.1 });
  b.at({ z: -l * 0.23, ry: Math.PI / 4 }, () => b.box(side, 1.5, side, { y: -0.2 }));   // the pointed bow
  b.mat('paint', '#31302e').box(w * 2.1, 0.12, l * 0.67, { y: 1.2, z: l * 0.1 });
  if (b.lod === 2) return;
  b.mat('paint', '#e9e4d6').box(w * 1.3, 1.6, l * 0.22, { y: 1.2, z: l * 0.22 });
  b.mat('paint', stripe).box(w * 1.45, 0.12, l * 0.26, { y: 2.8, z: l * 0.22 });
  if (b.detail) b.mat('iron-black').cylinder(0.05, 3.2, { y: 1.2, z: -l * 0.1, segments: 6 });
}

/**
 * The fishing harbour of Kumkapı: wooden boats tied two deep along the three jetties and one steel seiner at rest. The jetties and
 * quays are the map's. Origin: on the middle jetty, the water at y = 0, the land towards −Z.
 */
const STRIPES = ['#2f7d58', '#b23b32', '#2b5f9e', '#d99a2b', '#e9e4d6'];
/** x, z, heading (radians) of each boat. */
const BOATS: readonly (readonly [number, number, number])[] = [
  [-55, -14, 0.04], [-55, -3, -0.05], [-61, -8, Math.PI], [-3.4, -16, 0], [-3.6, -5, 0.06], [3.5, -12, Math.PI - 0.04], [3.4, 0, Math.PI],
  [51, -13, -0.03], [57, -7, Math.PI + 0.05], [27, -20, Math.PI / 2],
];

export default {
  build(b) {
    b.mat('iron-black').cylinder(0.14, 10.5, { x: 26, z: 22, segments: 5 });   // the seiner's mast, seen from far
    BOATS.forEach(([x, z, ry], i) => {
      if (b.lod === 2 && i % 2) return;
      b.at({ x, z, ry }, (c) => smallBoat(c, STRIPES[i % STRIPES.length]!, 9 + (i % 3)));
    });
    b.at({ x: 26, z: 22, ry: Math.PI / 2, s: 2.4 }, (c) => smallBoat(c, '#2b5f9e', 11));   // the seiner
  },
} satisfies LandmarkBuilder;
