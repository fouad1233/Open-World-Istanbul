import type { LandmarkBuilder } from '@contracts';
import { parishChurch } from '@kit/church/index.ts';
import { block } from './parts/block.ts';

/** Halki Theological School on Ümit Tepesi: a U of three storeys round the garden with the church of the Holy Trinity. */
export default {
  build(b) {
    const o = { floors: 3, storey: 4, wall: '#e6c98f', trim: '#f7efdc', roof: '#a9523a' };
    b.at(0, 0, 20, () => block(b, { ...o, w: 70, d: 14 }));
    for (const x of [-28, 28]) b.at(x, 0, -6, () => block(b, { ...o, w: 14, d: 38 }));
    b.at(0, 0, 0, () => parishChurch(b, { width: 11, depth: 18, h: 7.5, community: 'greek' }));
    b.at(0, 0, 12.6, () => {
      b.mat('plaster', '#f7efdc').box(14, 13, 1.2, { skip: 'b' });
      b.roof('gable', 14.6, 1.8, 3.2, { y: 13 });
    });
    b.anchor('photo.1', [0, 0, -45], Math.PI);
  },
} satisfies LandmarkBuilder;
