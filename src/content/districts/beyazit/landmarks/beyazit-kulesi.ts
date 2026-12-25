/**
 * Beyazıt Yangın Kulesi (1828): the white fire watch tower in the university grounds, 85 m with its mast. Square foot, round shaft,
 * the watch room with its ring of arched windows and three smaller rooms stacked on top. Lamps of the weather code at night.
 */
import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** One round room with tall windows, a cornice and a railed gallery. */
function room(b: ModelBuilderApi, y: number, r: number, h: number, windows: number): void {
  b.at(0, y, 0, () => {
    b.mat('limestone-pale').cylinder(r + 0.9, 0.5, { segments: 16 }).cylinder(r, h, { y: 0.5, segments: 16 }).cylinder(r + 0.45, 0.55, { y: h + 0.5, segments: 16 });
    if (b.lod === 2) return;
    b.ring(windows, r * 0.985, () => {
      b.mat('window').box(r * 0.34, h * 0.55, 0.14, { y: 0.5 + h * 0.18 });
      b.mat('marble').box(r * 0.46, 0.2, 0.3, { y: 0.5 + h * 0.74 });
      if (b.detail) b.mat('iron-black').box(0.07, 1.1, 0.07, { x: r * 0.2, y: 0.5, z: -0.75 }).box((2 * Math.PI * (r + 0.75)) / windows, 0.07, 0.07, { y: 1.6, z: -0.75 });
    });
  });
}

export default {
  build(b) {
    b.solid(() => b.mat('limestone').box(12.6, 6, 12.6));
    b.mat('limestone-pale').box(13.2, 0.6, 13.2, { y: 6 }).cylinder(5.2, 2.4, { y: 6.6, top: 4.6, segments: 16 });
    b.mat('plaster', '#ece5d4').cylinder(4.4, 42, { y: 9, top: 3.9, segments: 16 });
    if (b.lod < 2) {
      for (let y = 15; y < 48; y += 8) b.ring(4, 4.15 - (y - 9) * 0.012, () => void b.mat('window').box(0.8, 1.7, 0.2, { y }));
      for (const y of [20, 35]) b.mat('limestone').cylinder(4.55, 0.35, { y, segments: 16 });
      b.mat('wood-dark').box(1.8, 3, 0.2, { z: -6.35 });
    }
    room(b, 51, 6.1, 6.4, 12);
    room(b, 58.4, 4.4, 4.8, 8);
    room(b, 64.2, 3.3, 4.2, 8);
    room(b, 69.4, 2.4, 3.6, 6);
    b.mat('lead').cone(2.6, 2.6, { y: 74, segments: 16 });
    b.mat('metal-painted', '#c9ccd0').cylinder(0.14, 8.4, { y: 76.5, segments: 6 });
    b.mat('led-blue').sphere(0.45, { y: 76.4, segments: 8 });
    b.mat('fabric', '#c8102e').box(2.6, 1.6, 0.06, { x: 1.4, y: 83.2 });
    b.light([0, 55, -7], { color: '#9fc4ff', intensity: 200, range: 24, when: 'night' });
  },
} satisfies LandmarkBuilder;
