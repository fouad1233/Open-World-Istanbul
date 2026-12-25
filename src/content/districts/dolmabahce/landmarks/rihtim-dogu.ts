import type { LandmarkBuilder } from '@contracts';
import { palaceQuay } from './parts/quay.ts';

/** Quay of the Ceremonial Hall, the harem and the crown prince's residence. Origin: middle of the sea wall; y = 0 is the walk; -Z = sea (159 degrees). */
export default { build: (b) => palaceQuay(b, { length: 326, gates: [130, 41, -86] }) } satisfies LandmarkBuilder;
