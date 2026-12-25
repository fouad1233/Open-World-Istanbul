import type { LandmarkBuilder } from '@contracts';
import { bellTower, parishChurch } from '@kit/church/index.ts';

/** Monastery of St George on Yüce Tepe: a small white church with a red roof and its bell tower. Door at -Z. */
export default {
  build(b) {
    parishChurch(b, { width: 11, depth: 16, h: 6, community: 'greek' });
    b.at(8, 0, -6, () => bellTower(b, { h: 11, w: 2.6 }));
    b.anchor('photo.1', [0, 0, -20], Math.PI);
  },
} satisfies LandmarkBuilder;
