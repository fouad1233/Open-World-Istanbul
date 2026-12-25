import type { LandmarkBuilder } from '@contracts';

/** The upper station of the Tünel (1875): three round arches of stone in front of Metro Han, the name above them. Front (-Z) to the square. */
export default {
  build(b) {
    b.mat('limestone', '#dccdae');
    for (const x of [-4.2, 0, 4.2]) b.arch(4.2, 5.6, 1.1, { x, shape: 'round', pier: 0.7, top: 0.6 });
    b.box(13.4, 1.6, 1.2, { y: 5.6 }).box(14, 0.35, 1.6, { y: 7.2 });
    b.box(5, 0.9, 1.2, { y: 7.55 });
    b.mat('plaster', '#1c1a19').box(12.4, 4.6, 0.1, { z: 0.45 });
    for (const x of [-6.7, -2.1, 2.1, 6.7]) b.mat('limestone', '#dccdae').collideBox(0.7, 5.6, 1.1, { x });
    b.at({ y: 6.4, z: -0.66, ry: Math.PI }, () => b.sign('TÜNEL', 6, 1.1, { color: '#f6e7c1', background: '#6d1f1c', glow: 0.7 }));
    if (b.lod === 2) return;
    b.at({ y: 8, z: -0.66, ry: Math.PI }, () => b.sign('1875', 2, 0.6, { color: '#3b2c22', background: '#dccdae' }));
    b.mat('iron-black');
    for (const x of [-4.2, 0, 4.2]) for (let i = -5; i <= 5; i++) b.box(0.05, 1.3, 0.05, { x: x + i * 0.26, y: 3.3, z: 0.39 });
    for (const x of [-6.7, -2.1, 2.1, 6.7]) {
      b.box(0.1, 0.1, 0.5, { x, y: 4.3, z: -0.75 });
      b.mat('glass', '#ffdf9a').box(0.3, 0.45, 0.3, { x, y: 3.85, z: -0.95 }).mat('iron-black');
    }
    for (const x of [-2.1, 2.1]) b.light([x, 3.8, -1.2], { color: '#ffd390', intensity: 50, range: 10, when: 'night' });
    b.anchor('door.main', [0, 0, -1.4], 0).anchor('photo.1', [0, 0, -12], Math.PI);
  },
} satisfies LandmarkBuilder;
