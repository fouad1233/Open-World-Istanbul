import type { LandmarkBuilder } from '@contracts';
import { glassPier } from '@kit/waterfront/index.ts';

/** Karaköy ferry pier for the Kadıköy boats. Origin at deck level in the middle, −Z looks to the sea. */
export default {
  build(b) {
    glassPier(b, { name: 'KARAKÖY', lines: ['KADIKÖY  14:15', 'KADIKÖY  14:35'], w: 22, d: 18, h: 5.2, roof: 'wave', accent: '#1d5f99', berth: 6 });
    b.mat('metal-painted', '#1d5f99').cylinder(0.12, 9, { x: 9.5, z: 7, segments: 6 }).box(1.6, 0.9, 0.06, { x: 10.3, y: 8, z: 7 });
  },
} satisfies LandmarkBuilder;
