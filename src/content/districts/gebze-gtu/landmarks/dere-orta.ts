import type { LandmarkBuilder } from '@contracts';
import { running, stream } from './parts/stream.ts';

/** Stream of the campus from above the road bridge, where the film looks down it, towards the railway. Origin: middle of the piece at sea level, -Z looks north; the bed is baked in `parts/stream.json`. */
export default {
  build: (b) => stream(b, 'gtu-dere-kopru', { left: 17, right: 2.4, reeds: 3.2, tufts: 2.6, boulders: 2.1, stones: 2.2 }),
  live: (ctx, site) => running('gtu-dere-kopru', ctx, site),
} satisfies LandmarkBuilder;
