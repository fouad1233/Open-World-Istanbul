import type { LandmarkBuilder } from '@contracts';
import { glassPier } from '@kit/waterfront/index.ts';

/** Ferry pier east of the bridge. Origin: middle of the hall on the quay; −Z = sea. Plan from the map, glass hall of the type that stands there. */
export default {
  build(b) {
    glassPier(b, { name: 'EMİNÖNÜ', lines: ['KADIKÖY  14:20', 'ÜSKÜDAR  14:25'], w: 37, d: 11, berth: 6, sea: 1.3 });
    if (b.lod === 2) b.mat('metal-painted', '#1d5f99').box(5.6, 1.4, 0.2, { y: 5.8 });
    b.anchor('photo.1', [22, 0, 12], Math.PI / 4);
  },
} satisfies LandmarkBuilder;
