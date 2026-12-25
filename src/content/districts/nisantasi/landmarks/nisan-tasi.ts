import type { LandmarkBuilder } from '@contracts';

/**
 * Nişan stone: the marble pillars that marked how far the sultan's arrows and bullets flew, and that gave
 * Nişantaşı its name. Origin at the foot of the pillar, −Z is the inscribed face.
 */
export default {
  build(b) {
    b.mat('limestone').box(2, 0.35, 2).box(1.4, 0.3, 1.4, { y: 0.35 });
    b.mat('marble').box(1.05, 1.1, 1.05, { y: 0.65, bevel: 0.05 }).box(1.25, 0.18, 1.25, { y: 1.75 });
    b.cylinder(0.42, 3.1, { top: 0.32, segments: 16, y: 1.93 });
    b.cylinder(0.46, 0.18, { segments: 16, y: 5.03 });
    b.lathe([[0.2, 0], [0.46, 0.35], [0.34, 0.6], [0.16, 0.7], [0.24, 0.86], [0, 1.05]], { y: 5.21 });
    b.sign('NİŞAN TAŞI', 0.85, 0.3, { y: 1.3, z: -0.55, background: '#22483a', color: '#e8cf7a' });
    b.collideBox(1.4, 5, 1.4);
    b.anchor('photo.1', [0, 0, -5], Math.PI);
  },
} satisfies LandmarkBuilder;
