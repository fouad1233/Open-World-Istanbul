import type { LandmarkBuilder } from '@contracts';

/** Gate of the Technical University's Ayazağa campus: two stone pylons, a beam with the name and a gold disc for the bee emblem,
 *  wide enough for the campus road. Origin: middle of the road, −Z north. A simplified form. */
export default {
  build(b) {
    for (const x of [-9, 9]) {
      b.mat('travertine').box(2.6, 8.4, 2.2, { x, bevel: 0.08 });
      b.mat('granite', '#8d8a84').box(3, 1, 2.6, { x });
      b.collideBox(2.8, 8.4, 2.4, { x });
    }
    b.mat('metal-painted', '#14335c').box(21, 1.5, 1.1, { y: 7.2 });
    b.sign('İSTANBUL TEKNİK ÜNİVERSİTESİ', 15, 1.1, { y: 7.4, z: -0.57, background: '#14335c', color: '#ffffff', glow: 0.6 });
    b.sign('İTÜ · 1773', 8, 1.1, { y: 7.4, z: 0.57, ry: Math.PI, background: '#14335c', color: '#ffffff' });
    b.at({ y: 9.7, z: -0.15, rx: Math.PI / 2 }, (c) => c.mat('brass').cylinder(1.1, 0.3, { segments: 24 }));
    if (b.detail) b.mat('iron-black').box(0.5, 0.9, 0.1, { y: 9.25, z: -0.2 }).box(1.4, 0.18, 0.1, { y: 9.8, z: -0.2 });
    b.light([0, 6.6, -1.2], { color: '#dfe9ff', intensity: 60, range: 16, when: 'night' });
    b.anchor('photo.1', [0, 0, -14], Math.PI);
  },
} satisfies LandmarkBuilder;
