import type { LandmarkBuilder } from '@contracts';
import { kiosk } from './parts/kiosk.ts';

/** Çadır Pavilion (1870s) by the pond. */
export default { build(b) { kiosk(b, { w: 16, d: 11, wall: '#dfc7a0', trim: '#f2ead9', bays: 5 }); } } satisfies LandmarkBuilder;
