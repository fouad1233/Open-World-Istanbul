import type { LandmarkBuilder } from '@contracts';
import { terrace } from './parts/akaretler.ts';
import { EAST_ROW } from './parts/plots.ts';

/** Akaretler, the lower row on the east side. Origin: Süleyman Seba Street near its middle; -Z = north. */
export default { build: (b) => terrace(b, EAST_ROW) } satisfies LandmarkBuilder;
