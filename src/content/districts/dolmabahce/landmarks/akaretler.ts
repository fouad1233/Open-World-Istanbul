import type { LandmarkBuilder } from '@contracts';
import { terrace } from './parts/akaretler.ts';
import { SOUTH_ROW } from './parts/plots.ts';

/** Akaretler, the curved row on the south side of the hill. Origin: Süleyman Seba Street near its middle; -Z = north. */
export default { build: (b) => terrace(b, SOUTH_ROW) } satisfies LandmarkBuilder;
