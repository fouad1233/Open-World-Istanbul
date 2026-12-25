import type { LandmarkBuilder } from '@contracts';
import { block } from './parts/block.ts';

/** Naval High School on the quay (the old Bahriye): two long cream wings joined in the middle, red tile roofs, flag. */
export default {
  build(b) {
    const o = { floors: 3, storey: 4.1, wall: '#efe3c2', trim: '#fbf6e8', roof: '#a24a34' };
    for (const z of [-15, 15]) b.at(0, 0, z, () => block(b, { ...o, w: 78, d: 14 }));
    b.at(-14, 0, 0, () => block(b, { ...o, w: 16, d: 16 }));
    // Pedimented centrepiece towards the town.
    b.at(0, 0, -22.6, () => {
      b.mat('plaster', '#fbf6e8').box(16, 13.4, 1.4, { skip: 'b' });
      if (b.lod < 2) for (let f = 0; f < 3; f++) for (let i = -2; i <= 2; i++) b.window(1.4, 2.5, { x: i * 2.9, y: f * 4.1 + 0.9, z: -0.72, shape: 'round' });
      b.roof('gable', 16.6, 2, 3, { y: 13.4 });
      b.sign('DENİZ LİSESİ', 8, 1, { y: 12.6, z: -0.8 });
    });
    b.mat('iron-black').cylinder(0.12, 9, { x: 0, y: 14.5, z: -22.6, segments: 6 });
    b.mat('wood-painted', '#c8102e').box(3.2, 2.1, 0.06, { x: 1.7, y: 21.3, z: -22.6 });
    b.light([0, 4, -27], { color: '#ffe0b0', intensity: 110, range: 22, when: 'night' });
    b.anchor('door.main', [0, 0, -23.6], 0).anchor('photo.1', [0, 0, -55], Math.PI);
  },
} satisfies LandmarkBuilder;
