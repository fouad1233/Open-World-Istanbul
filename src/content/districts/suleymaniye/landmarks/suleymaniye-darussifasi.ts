import type { LandmarkBuilder } from '@contracts';
import { Parts } from '@kit/ottoman/index.ts';
import { terracedCloister } from './parts/cloister.ts';

/** Hospital of the complex: two courts on the western slope. Origin: middle of the plan, floor on street level; −Z looks to the street (south-east). */
export default {
  build(b) {
    const parts = new Parts();
    parts.at(b, { x: 14, z: 0 }, () => terracedCloister(b, parts, { width: 29, depth: 53, drop: 8.5, hall: false }));
    parts.at(b, { x: -14.6, z: -6 }, () => terracedCloister(b, parts, { width: 28, depth: 41, drop: 8.5, hall: false }));
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
