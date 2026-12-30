import type { LandmarkBuilder } from '@contracts';
import { running, stream } from './parts/stream.ts';

/** Stream of the campus past the congress centre. Origin: middle of the piece at sea level, -Z looks north; the bed is baked in `parts/stream.json`. */
export default {
  build: (b) => stream(b, 'gtu-dere-kongre', { left: 5, right: 2, reeds: 0.8, tufts: 1.4, boulders: 0.35, stones: 0.8 }),
  live: (ctx, site) => running('gtu-dere-kongre', ctx, site),
} satisfies LandmarkBuilder;
