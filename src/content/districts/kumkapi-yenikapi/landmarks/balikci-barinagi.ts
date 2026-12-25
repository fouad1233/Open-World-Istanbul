import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** A small wooden boat, bow to −Z, the water at y = 0. Far cheaper than the kit's walkable ones, so that a whole harbour fits. */
function smallBoat(b: ModelBuilderApi, stripe: string, l: number): void {
  const w = l * 0.16, plan = (k: number): [number, number][] => [[-w * k, (-l / 2) * k], [w * k, (-l / 2) * k], [w * k, l * 0.18], [0, (l / 2) * k], [-w * k, l * 0.18]];
  b.at({ y: 0.15, rx: -Math.PI / 2 }, () => b.mat('paint', '#31302e').extrude(plan(0.92), 0.6));
  b.at({ y: 0.65, rx: -Math.PI / 2 }, () => b.mat('paint', stripe).extrude(plan(1), 0.45));
  if (b.lod === 2) return;
  b.mat('paint', '#e9e4d6').box(w * 1.3, 1.2, l * 0.22, { y: 0.55, z: l * 0.22 });
  b.mat('paint', stripe).box(w * 1.45, 0.12, l * 0.26, { y: 1.75, z: l * 0.22 });
  if (b.detail) b.mat('iron-black').cylinder(0.04, 2, { y: 0.55, z: -l * 0.1, segments: 6 });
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
    b.mat('iron-black').cylinder(0.14, 8, { x: 26, z: 22, segments: 5 });   // the seiner's mast
    BOATS.forEach(([x, z, ry], i) => {
      if (b.lod === 2 && i % 2) return;
      b.at({ x, z, ry }, (c) => smallBoat(c, STRIPES[i % STRIPES.length]!, 7.6 + (i % 3) * 0.8));
    });
    b.at({ x: 26, z: 22, ry: Math.PI / 2 }, (c) => smallBoat(c, '#2b5f9e', 26));
  },
} satisfies LandmarkBuilder;
