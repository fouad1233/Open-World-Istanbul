import type { LandmarkBuilder } from '@contracts';
import { clockTower } from '@kit/ottoman/index.ts';

/** Tophane Clock Tower (1849), 15 m. */
export default { build(b) { clockTower(b, { h: 15, storeys: 3, w: 4.6 }); } } satisfies LandmarkBuilder;
