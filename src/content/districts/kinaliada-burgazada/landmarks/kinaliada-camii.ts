import type { LandmarkBuilder } from '@contracts';

/** Kınalıada Mosque (1964, Turhan Uyaroğlu and Başar Acarlı): a faceted pointed roof over glass and a needle minaret. Entrance at -Z. */
export default {
  build(b) {
    b.mat('plaza-stone').box(24, 0.3, 24, { skip: 'b' });
    b.mat('glass-dark', '#3f5f68').cylinder(8.6, 3.4, { y: 0.3, segments: 8 });
    b.mat('stucco-white').cylinder(9.6, 0.5, { y: 3.7, segments: 8 });
    // Folded roof: a steep eight-sided pyramid with four sharp gables leaning out of it.
    b.mat('plaster', '#d9d6cc').cone(9.4, 11, { y: 4.2, segments: 8 });
    for (let i = 0; i < 4; i++) b.at({ y: 4.2, ry: i * Math.PI / 2 }, () => {
      b.tri([-4.6, 0, -8.8], [0, 6.8, -9.6], [0, 8, -2]);
      b.tri([0, 6.8, -9.6], [4.6, 0, -8.8], [0, 8, -2]);
      b.mat('glass-dark', '#3f5f68').tri([-4.6, 0, -8.8], [4.6, 0, -8.8], [0, 6.8, -9.6]).mat('plaster', '#d9d6cc');
    });
    b.mat('stucco-white').cylinder(0.55, 22, { x: 10, z: -8, segments: 8 });
    b.cylinder(1.1, 0.5, { x: 10, y: 17, z: -8, segments: 10 });
    b.cone(0.62, 4, { x: 10, y: 22, z: -8, segments: 8 });
    b.collideCylinder(8.6, 6);
    b.light([0, 2.5, -13], { color: '#ffe2b8', intensity: 80, range: 16, when: 'night' });
    b.anchor('door.main', [0, 0, -12], 0);
  },
} satisfies LandmarkBuilder;
