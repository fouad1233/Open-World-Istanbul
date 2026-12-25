import type { LandmarkBuilder } from '@contracts';
import { kiosk } from './parts/kiosk.ts';

/** Malta Pavilion (1870s) above the strait, with its terrace. */
export default { build(b) { kiosk(b, { w: 17, d: 14, wall: '#e9d7ae', trim: '#f6f1e4', bays: 5 }); } } satisfies LandmarkBuilder;
