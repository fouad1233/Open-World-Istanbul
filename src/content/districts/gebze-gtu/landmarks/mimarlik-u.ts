import type { LandmarkBuilder } from '@contracts';
import { annex } from './parts/annex.ts';

/** Architecture, block U: two storeys. Origin: middle of the footprint; -Z looks south-east to Mimarlık Sokağı. No photograph found; built like its neighbours. */
export default { build: (b) => annex(b, 13.2, 29, 2, 'MİMARLIK U BLOK') } satisfies LandmarkBuilder;
