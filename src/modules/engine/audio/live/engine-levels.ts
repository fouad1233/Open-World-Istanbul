import type { CombustionId } from './engine-specs.ts';

/**
 * Gain in dB: while idling, added at the redline, added at full load. Measured, not chosen: with these numbers every engine idles at
 * about -31 dB and reaches about -17 dB (loudest 100 ms, see `dsp/level.ts`). Measure again after changing `engine-specs.ts`.
 */
export const LEVELS: Record<CombustionId, readonly [idle: number, revs: number, load: number]> = {
  i3: [-21.3, -0.7, 1.1],
  i4: [-22.1, -2.2, 0.7],
  i6: [-23.1, -4.7, 1.1],
  v6: [-23.8, -3.0, 0.5],
  v8: [-22.7, -2.2, 0.5],
  v10: [-25.6, -3.6, 1.8],
  v12: [-26.7, -4.5, 2.8],
  f1: [-34.6, 1.9, 3.9],
  diesel: [-25.8, -2.9, 1.6],
  truck: [-24.3, -1.9, 2.2],
  bus: [-23.0, -0.4, 1.6],
  scooter: [-23.5, -1.2, 2.3],
  moto: [-22.4, -3.5, 1.6],
  outboard: [-21.7, -3.9, 0.9],
  'marine-diesel': [-19.3, 2.3, 0.7],
  propeller: [-21.8, -0.4, 2.0],
};
