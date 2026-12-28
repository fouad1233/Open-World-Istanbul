import type { LandmarkBuilder } from '@contracts';
import { carport } from './parts/carport.ts';

/** Solar car park inside the main gate. Origin: middle; x runs along the rows. */
export default { build: (b) => carport(b, { l: 64, rows: [-5.9, 5.9], depth: 9.6 }) } satisfies LandmarkBuilder;
