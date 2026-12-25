import type { LandmarkBuilder } from '@contracts';
import { woodenMansion } from '@kit/houses/index.ts';

/** İsmet İnönü's summer house, today a museum: a calm white timber house with green shutters and a verandah. */
export default {
  build(b) {
    woodenMansion(b, { w: 12, d: 9, floors: 3, color: '#f2efe6', trim: '#ffffff', turret: 'none', verandah: true, shutters: true, wear: 0.08, anchor: 'door.main' });
    b.mat('wood-painted', '#ffffff').box(0.12, 0.12, 1.3, { y: 12.55, z: -5 });
    b.box(0.12, 3.2, 0.12, { y: 9.4, z: -4.5 });
  },
} satisfies LandmarkBuilder;
