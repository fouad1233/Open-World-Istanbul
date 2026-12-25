import type { LandmarkBuilder } from '@contracts';
import { palaceQuay } from './parts/quay.ts';

/** Quay of the garden and the state wing. Origin: middle of the sea wall; y = 0 is the walk; -Z = sea (159 degrees). */
export default { build: (b) => palaceQuay(b, { length: 326, gates: [70, -99] }) } satisfies LandmarkBuilder;
