import type { LandmarkBuilder } from '@contracts';
import { carport } from './parts/carport.ts';

/** Solar car park beside the library. Origin: middle; x runs along the rows. */
export default { build: (b) => carport(b, { l: 42, rows: [-14.2, 0, 15] }) } satisfies LandmarkBuilder;
