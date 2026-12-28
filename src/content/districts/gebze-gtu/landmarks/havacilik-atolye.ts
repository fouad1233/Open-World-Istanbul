import type { LandmarkBuilder } from '@contracts';
import { hall } from './parts/hall.ts';

/** Small sister of the aerospace hall, the engine test centre. Origin: middle of the footprint; -Z, the open gable, looks east to the large hall. */
export default { build: (b) => hall(b, { w: 18, l: 43.2, eaves: 5.4, ridge: 9.2, skirt: 3, back: 2.6, name: 'MOTOR TEST MERKEZİ' }) } satisfies LandmarkBuilder;
