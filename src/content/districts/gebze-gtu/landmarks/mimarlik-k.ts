import type { LandmarkBuilder } from '@contracts';
import { annex } from './parts/annex.ts';

/** Architecture, block K: one storey. Origin: middle of the footprint; -Z looks south-east to Mimarlık Sokağı. No photograph found; built like its neighbours. */
export default { build: (b) => annex(b, 10.1, 27.5, 1, 'MİMARLIK K BLOK') } satisfies LandmarkBuilder;
