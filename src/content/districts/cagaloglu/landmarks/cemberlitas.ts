/** Çemberlitaş, the Column of Constantine (330): porphyry drums held by iron hoops on a later masonry foot, about 35 m. */
import type { LandmarkBuilder } from '@contracts';

export default {
  build(b) {
    b.solid(() => b.mat('limestone').box(6.4, 1, 6.4).box(5.2, 5.4, 5.2, { y: 1 }));
    b.mat('limestone-pale').box(5.8, 0.5, 5.8, { y: 6.4 });
    b.mat('brick-byzantine').box(4.2, 3.2, 4.2, { y: 6.9 });
    b.mat('limestone').cylinder(2.3, 0.7, { y: 10.1, segments: 16 });
    let y = 10.8;
    for (let i = 0; i < 7; i++, y += 2.95) {
      const r = 1.62 - i * 0.035;
      b.mat('plaster', i % 2 ? '#7d433d' : '#6b3732').cylinder(r, 2.95, { y, top: r - 0.03, segments: 16 });
      b.mat('metal-painted', '#2a2422').cylinder(r + 0.28, 0.5, { y: y + 2.45, segments: 16 });
      if (b.detail) b.mat('plaster', '#4e2a2c').torus(r + 0.02, 0.07, { y: y + 1.3, segments: 16 });
    }
    b.mat('limestone').cylinder(1.45, 2.3, { y, top: 1.6, segments: 12 }).box(3.5, 0.55, 3.5, { y: y + 2.3 }).box(2.6, 0.5, 2.6, { y: y + 2.85 });
    b.light([0, 1, -6], { color: '#ffd9a0', intensity: 120, range: 16, when: 'night' });
    b.anchor('photo.1', [0, 0, -18], Math.PI).anchor('sit.1', [0, 1, -3], 0);
  },
} satisfies LandmarkBuilder;
