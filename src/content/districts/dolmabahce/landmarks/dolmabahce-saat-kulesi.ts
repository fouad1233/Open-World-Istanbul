import type { LandmarkBuilder } from '@contracts';
import { clockTower } from '@kit/ottoman/index.ts';

/** Clock tower in front of the Treasury Gate: four storeys, 27 m, 1895, Sarkis Balyan. Origin: middle of the tower. */
export default { build: (b) => clockTower(b, { h: 27, w: 8.2, storeys: 4, hour: 9.08 }) } satisfies LandmarkBuilder;
