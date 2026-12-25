import type { LandmarkBuilder } from '@contracts';
import { BAROQUE_MOSQUES, baroqueMosque } from '@kit/ottoman/index.ts';

/** Nusretiye Mosque (Krikor Balyan, 1826): the preset of the mosque kit. */
export default { build(b) { baroqueMosque(b, BAROQUE_MOSQUES.nusretiye); } } satisfies LandmarkBuilder;
