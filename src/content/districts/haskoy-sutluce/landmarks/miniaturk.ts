import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * Miniatürk: a handful of the park's models at their scale of 1:25 on the lawn beside the pond; Bosphorus Bridge, Galata Tower, a domed mosque,
 * the Maiden's Tower and Anıtkabir. Origin in the middle of the group, all models stay within 30 m.
 */
function bridge(b: ModelBuilderApi): void {
  b.mat('concrete').box(30, 0.5, 4);
  b.mat('glass-dark').box(28, 0.08, 3, { y: 0.5 });
  for (const x of [-9, 9]) for (const z of [-1, 1]) b.mat('metal-painted').box(0.35, 7, 0.35, { x, z, y: 0.5 });
  for (const x of [-9, 9]) b.mat('metal-painted').box(0.4, 0.3, 2.4, { x, y: 7.4 });
  b.mat('concrete').box(28, 0.25, 1.6, { y: 2.2 });
  if (!b.detail) return;
  b.mat('steel');
  for (const z of [-0.85, 0.85]) {
    for (let i = -13; i <= 13; i += 1) {
      const t = Math.abs(i) <= 9 ? (i / 9) ** 2 : ((13 - Math.abs(i)) / 4);
      const top = 2.6 + 4.8 * t;
      b.box(0.9, 0.08, 0.08, { x: i, y: top, z });
      b.box(0.04, Math.max(0.1, top - 2.4), 0.04, { x: i, y: 2.4, z });
    }
  }
}

export default {
  build(b) {
    b.at({ z: -16 }, () => bridge(b));
    b.at(-16, 0, 2, () => {
      b.mat('limestone').cylinder(1.3, 5, { segments: 14 });
      b.mat('limestone-pale').cylinder(1.5, 0.5, { y: 5, segments: 14 });
      b.mat('lead').cone(1.3, 2.2, { y: 5.5, segments: 14 });
    });
    b.at(3, 0, 3, () => {
      b.mat('marble-grey').box(9, 0.4, 9);
      b.mat('limestone-pale').box(6, 2.2, 6, { y: 0.4 });
      b.mat('lead').dome(2.3, { y: 2.6, rise: 2 });
      for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]] as const) b.dome(0.9, { x, y: 2.6, z, rise: 0.7 });
      for (const [x, z] of [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]] as const) {
        b.mat('limestone-pale').cylinder(0.22, 6, { x, y: 0.4, z, segments: 8 });
        b.mat('lead').cone(0.3, 1.6, { x, y: 6.4, z, segments: 8 });
      }
    });
    b.at(16, 0, 6, () => {
      b.mat('limestone').box(6, 0.6, 5);
      b.mat('plaster').box(3, 1.6, 2.6, { y: 0.6 });
      b.mat('plaster').cylinder(0.8, 3.2, { x: 1, y: 0.6, segments: 8 });
      b.mat('lead').cone(0.95, 1.2, { x: 1, y: 3.8, segments: 8 });
      b.mat('roof-tile').roof('hip', 3.2, 2.8, 0.7, { y: 2.2 });
    });
    b.at(-3, 0, 17, () => {
      b.mat('limestone').box(11, 0.6, 7);
      b.mat('limestone-pale');
      for (let i = 0; i < 9; i += 1) for (const z of [-2.4, 2.4]) b.box(0.35, 2.6, 0.35, { x: -4.4 + i * 1.1, y: 0.6, z });
      b.box(10, 0.8, 5.6, { y: 3.2 });
    });
    for (const [x, z, sx, sz] of [[0, -16, 30, 4], [-16, 2, 3, 3], [3, 3, 9, 9], [16, 6, 6, 5], [-3, 17, 11, 7]] as const) b.collideBox(sx, 1.2, sz, { x, z });
    b.anchor('photo.1', [-24, 0, -6], -Math.PI / 2).anchor('photo.2', [10, 0, 18], 0);
  },
} satisfies LandmarkBuilder;
