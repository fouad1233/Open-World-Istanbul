import type { LandmarkBuilder } from '@contracts';

/**
 * A floating dock with a small ship on its keel blocks: a pontoon deck between two tall hollow walls with cranes on top, open at both ends.
 * Origin: middle of the pontoon, the water at y = 0.
 */
const W = 36, L = 90, DECK = 1.6, WALL = 11;

export default {
  build(b) {
    b.mat('paint', '#7c2f27').box(W, 1, L, { y: -0.4 });
    b.mat('paint', '#6d7377').box(W - 8, DECK - 0.6, L, { y: 0.6 });
    b.collideBox(W, DECK + 0.4, L, { y: -0.4 });
    for (const s of [-1, 1]) {
      const x = s * (W / 2 - 2);
      b.mat('paint', '#2f5f7d').box(4, WALL, L, { x, y: 0.6 }).collideBox(4, WALL, L, { x, y: 0.6 });
      b.mat('paint', '#e6e2d8').box(4.3, 0.7, L + 0.3, { x, y: WALL + 0.6 });
      for (const z of [-24, 24]) {
        b.mat('paint', '#e0a63a').box(1.4, 5, 1.4, { x, y: WALL + 1.3, z }).box(3, 1.8, 3, { x, y: WALL + 6.3, z });
        b.box(14, 0.6, 0.6, { x: x - s * 6, y: WALL + 7.4, z });
      }
      if (b.detail) for (let z = -L / 2 + 4; z < L / 2; z += 6) b.mat('paint', '#24485f').box(0.25, WALL - 0.4, 0.5, { x: x + s * 2.05, y: 0.8, z });
      b.light([x - s * 2.4, WALL, 0], { color: '#ffe0a8', intensity: 500, range: 30, when: 'night' });
    }
    if (b.lod < 2) {
      for (let z = -12; z <= 12; z += 4) b.mat('concrete').box(2.4, 1.4, 1.2, { y: DECK, z });
      b.mat('paint', '#8c2f25').box(8, 2.2, 30, { y: DECK + 1.3 });
      b.mat('paint', '#23272b').box(8.4, 2.4, 31, { y: DECK + 3.4 });
      b.mat('paint', '#e9e4d6').box(6, 3, 9, { y: DECK + 5.7, z: 6 });
      b.mat('paint', '#e0a63a').cylinder(1.1, 3, { y: DECK + 8.6, z: 8, segments: 10 });
    }
  },
} satisfies LandmarkBuilder;
