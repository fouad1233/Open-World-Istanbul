import type { LandmarkBuilder } from '@contracts';
import { wing } from './parts/wing.ts';

/**
 * Cibali tobacco factory (1884), today Kadir Has University: four parallel brick halls with their gables to the Golden Horn.
 * Origin in the middle of the block, -Z looks east-north-east to the water. 66 x 50 m (w525963921, w525964009-11).
 */
export default {
  build(b, { lod }) {
    for (let i = 0; i < 4; i += 1) {
      b.at({ x: -24.3 + i * 16.2, ry: Math.PI / 2 }, () => wing(b, { len: 49, depth: 15.6, h: 11, wall: 'brick', trim: 'limestone-pale', roof: 'roof-tile-marseille', rise: 3.8, kind: 'gable', rows: [1.2, 4.6, 8], bay: 4, win: [1.5, 2.2] }, lod));
      // The gable ends to the water have their own windows.
      if (lod < 2) {
        for (const y of [1.2, 4.6, 8]) for (const dx of [-4.6, 0, 4.6]) b.mat('glass-dark').box(1.8, 2.2, 0.16, { x: -24.3 + i * 16.2 + dx, y, z: -24.55 });
        b.mat('limestone-pale').box(15.8, 0.35, 0.4, { x: -24.3 + i * 16.2, y: 11, z: -24.6 });
      }
    }
    b.mat('wood-dark').box(4.2, 4.2, 0.3, { x: -8.1, z: -24.75 });
    if (b.detail) b.sign('KADİR HAS ÜNİVERSİTESİ', 12, 1, { x: -8.1, y: 4.35, z: -24.85 });
    b.light([0, 4, -28], { color: '#ffd9a0', intensity: 180, range: 24, when: 'night' });
    b.anchor('door.main', [-8.1, 0, -26], 0).anchor('photo.1', [0, 0, -48], Math.PI);
  },
} satisfies LandmarkBuilder;
