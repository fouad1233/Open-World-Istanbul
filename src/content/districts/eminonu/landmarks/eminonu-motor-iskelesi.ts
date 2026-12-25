import type { LandmarkBuilder } from '@contracts';
import { passengerBoat } from '@kit/boat/index.ts';
import { glassPier } from '@kit/waterfront/index.ts';

/** Pier of the motorboats on the Golden Horn side, with one boat waiting. Origin: middle of the hall on the quay; −Z = water. */
export default {
  build(b) {
    glassPier(b, { name: 'HALİÇ MOTORLARI', lines: ['ÜSKÜDAR  14:10', 'KARAKÖY  14:15'], w: 40, d: 7.6, h: 4.2, berth: 7, sea: 1.3, accent: '#1f7a5c', gates: 2 });
    if (b.lod === 2) {
      b.mat('metal-painted', '#1f7a5c').box(9, 2.4, 0.2, { y: 4.8 });
      b.mat('wood-painted', '#f1efe8').box(23, 2.6, 5, { x: 2, y: -1.3, z: -14.2 }).box(14, 2.6, 4, { x: 3, y: 1.3, z: -14.2 });
      return;
    }
    b.at({ x: 2, y: -1.33, z: -14.2, ry: Math.PI / 2 }, () => passengerBoat(b, { accent: '#1f7a5c' }));
    if (b.lod === 1) b.mat('white').box(0.12, 2.4, 0.12, { x: -4.6, y: 4.9, z: -14.2 });
    // Bracket of the life ring behind the wheelhouse.
    if (b.detail) b.mat('steel').box(0.7, 0.05, 0.05, { x: -3.31, y: 3.1, z: -14.2 });
  },
} satisfies LandmarkBuilder;
