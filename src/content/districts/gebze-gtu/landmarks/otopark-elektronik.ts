import type { LandmarkBuilder } from '@contracts';
import { carport } from './parts/carport.ts';

/** Solar car park of Electronics and Civil Engineering. Origin: middle; x runs along the rows. */
export default { build: (b) => carport(b, { l: 50, rows: [0], depth: 12 }) } satisfies LandmarkBuilder;
