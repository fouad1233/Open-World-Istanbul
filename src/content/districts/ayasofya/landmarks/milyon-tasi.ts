import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * The Million, a last pillar of the arch from which Byzantium measured every road of the empire, and behind it the stump of an
 * Ottoman water tower. Origin: the pillar; −Z looks south to the tram line. The tower stands 7 m to the north-east, as on the map.
 */
function pillar(b: ModelBuilderApi): void {
  b.mat('marble', '#cfc6b4').box(1.25, 0.5, 1.15, { y: 0.1, bevel: 0.05 });
  // Broken at the top, chewed at the edges.
  b.warp({ twist: 0.05, taper: 0.9, lean: [0.03, 0.02] }, () => {
    b.mat('marble', '#d8d0bf').box(0.84, 3.3, 0.7, { y: 0.6, bevel: 0.07 });
    if (b.detail) b.mat('marble', '#b9ae9a').box(0.87, 0.22, 0.73, { y: 1.5, bevel: 0.05 }).box(0.5, 0.34, 0.45, { x: 0.1, y: 3.85, bevel: 0.1 });
  });
}

function waterTower(b: ModelBuilderApi): void {
  b.mat('ashlar-rough', '#c2b294').at(0, -0.6, 0, () => {
    b.box(3.4, 1.7, 3.4, { skip: 'b' });
    b.warp({ taper: 0.86 }, () => b.box(2.9, 7.4, 2.9, { y: 1.7, skip: 'b' }));
  });
  b.collideBox(3.2, 8, 3.2);
  if (b.lod === 2) return;
  for (const y of [2.4, 3.6, 4.8, 6, 7.2]) { const w = 2.94 - (y - 1) * 0.055; b.mat('brick-byzantine', '#b57a62').box(w, 0.26, w, { y, skip: 'tb' }); }
  if (!b.detail) return;
  // The crown is gone; blocks and weeds are left.
  for (let i = 0; i < 9; i++) b.mat('ashlar-rough', '#b4a586').box(0.5 + b.random() * 0.5, 0.25 + b.random() * 0.5, 0.5, { x: b.random() * 1.8 - 0.9, y: 8.4, z: b.random() * 1.8 - 0.9, ry: b.random(), bevel: 0.05 });
  b.mat('roof-tile').tube([[1.2, 0.3, -1.52], [1.12, 7.6, -1.3]], 0.09);
}

export default {
  build(b) {
    if (b.lod < 2) pillar(b);
    b.collideBox(1, 4, 0.9);
    b.at({ x: -6.9, z: 7, ry: 0.4 }, () => waterTower(b));
    if (b.lod === 2) return;
    // Low kerb with a railing around the old floor.
    b.mat('gravel').box(4.6, 0.1, 4.6, { y: -0.02, skip: 'b' });
    b.mat('limestone', '#cbbfa6');
    for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => {
      b.mat('limestone', '#cbbfa6').box(5, 0.34, 0.3, { y: -0.1, z: -2.35, skip: 'b' });
      if (b.detail) b.mat('iron-black').at(0, 0.24, -2.35, () => b.balustrade([[2.4, 0, 0], [-2.4, 0, 0]], { style: 'bars' }));
      b.collideBox(5, 1, 0.3, { z: -2.35 });
    });
    b.sign('MİLYON TAŞI', 1.5, 0.42, { y: 0.75, z: -2.62, background: '#5b2d1a', color: '#ffffff' });
    b.light([1.8, 0.4, -1.8], { color: '#ffd49a', intensity: 60, range: 9, when: 'night' });
    b.anchor('photo.1', [2.4, 0, -6], Math.PI * 0.95);
  },
} satisfies LandmarkBuilder;
