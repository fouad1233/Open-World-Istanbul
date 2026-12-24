import type { LandmarkBuilder } from '@contracts';
import { seafrontPalace } from '@kit/palace/index.ts';
import { OFFICE, palace } from './parts/palace.ts';

/** Office of the sultan's private treasury, between the gate and the water. Origin: middle of the sea front; -Z = sea (159 degrees). */
export default {
  build(b) {
    seafrontPalace(b, { ...palace([{ w: 15, bays: 4 }, { w: 14.6, bays: 4, out: 2, top: 'pediment' }, { w: 15, bays: 4 }], 24.4, OFFICE), urns: 1, crownHeight: 1.1, roofHeight: 2.6 });
  },
} satisfies LandmarkBuilder;
