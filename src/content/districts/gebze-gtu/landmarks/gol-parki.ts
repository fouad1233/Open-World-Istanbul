import type { LandmarkBuilder } from '@contracts';

/**
 * Pond park: big red letters on the shore, two pergolas, a jetty of planks. Origin: south shore of the pond; -Z looks to the water.
 * After the official campus map; the pond itself is water of the city map.
 */
export default {
  build(b) {
    b.at({ x: -19, y: -0.08, z: 4, ry: Math.PI }, () => {
      b.mat('concrete', '#c9c6be').box(6.4, 0.6, 1, { y: -0.3 });
      b.collideBox(6.4, 1.8, 0.8);
      b.mat('metal-painted', '#c8202f').text('GTÜ', 1.7, { y: 0.3, z: 0.2, depth: 0.42, weight: 0.3 });
    });
    for (const x of [7, 14]) b.at(x, 0, 5, () => {
      b.solid(() => b.mat('wood-deck').box(4.4, 0.14, 3.6));
      b.mat('wood-dark', '#6d4228');
      for (const [px, pz] of [[-2, -1.6], [2, -1.6], [2, 1.6], [-2, 1.6]] as const) b.box(0.14, 2.6, 0.14, { x: px, z: pz });
      for (const z of [-1.6, 1.6]) b.box(4.9, 0.18, 0.1, { y: 2.6, z });
      if (b.detail) for (let i = 0; i <= 9; i++) b.box(0.07, 0.14, 4.2, { x: -2.2 + i * 0.49, y: 2.78 });
      b.mat('wood-light', '#a5714a').box(2, 0.06, 0.8, { y: 0.86 }).box(1.7, 0.72, 0.08, { y: 0.14 }).box(2, 0.05, 0.34, { y: 0.56, z: -0.85 }).box(2, 0.05, 0.34, { y: 0.56, z: 0.85 });
      if (b.detail) for (const s of [-0.7, 0.7]) b.box(0.08, 0.44, 1.7, { x: s, y: 0.14 });
      b.anchor(`sit.${x === 7 ? 1 : 3}`, [-0.4, 0.61, 0.85], 0).anchor(`sit.${x === 7 ? 2 : 4}`, [0.4, 0.61, -0.85], Math.PI);
    });
    b.anchor('photo.1', [-19, -0.08, 9], 0);
  },
} satisfies LandmarkBuilder;
