import type { LandmarkBuilder } from '@contracts';
import { carport } from './parts/carport.ts';

/** Large solar car park between the café and the basic sciences. Origin: middle; x runs along the rows. */
export default { build: (b) => carport(b, { l: 94, rows: [-21.6, -7.2, 7.2, 21.6] }) } satisfies LandmarkBuilder;
