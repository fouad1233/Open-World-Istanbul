import type { LandmarkBuilder } from '@contracts';
import { woodenMansion } from '@kit/houses/index.ts';

/** The house of the story writer Sait Faik Abasıyanık, now his museum. */
export default {
  build(b) {
    woodenMansion(b, { w: 12, d: 10, floors: 3, color: '#efe7d3', trim: '#ffffff', turret: 'right', turretRoof: 'spire', verandah: true, shutters: true, wear: 0.2, anchor: 'door.main' });
    b.sign('SAİT FAİK MÜZESİ', 3.6, 0.5, { y: 3.2, z: -5.6 });
  },
} satisfies LandmarkBuilder;
