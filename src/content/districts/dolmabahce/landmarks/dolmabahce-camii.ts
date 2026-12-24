import type { LandmarkBuilder } from '@contracts';
import { BAROQUE_MOSQUES, baroqueMosque } from '@kit/ottoman/index.ts';

/** Bezmiâlem Valide Sultan Mosque, 1853-1855, Garabed Balyan. Origin: middle of the prayer hall; -Z = sultan's lodge and street (north-west). */
export default { build: (b) => baroqueMosque(b, { ...BAROQUE_MOSQUES.dolmabahce, lodge: { width: 52, depth: 13, h: 11 } }) } satisfies LandmarkBuilder;
