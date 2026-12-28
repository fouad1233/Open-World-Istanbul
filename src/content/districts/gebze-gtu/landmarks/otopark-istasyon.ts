import type { LandmarkBuilder } from '@contracts';
import { carport } from './parts/carport.ts';

/** Solar car park between the station and the brick institutes. Origin: middle; x runs along the rows. */
export default { build: (b) => carport(b, { l: 132, rows: [0], depth: 12 }) } satisfies LandmarkBuilder;
