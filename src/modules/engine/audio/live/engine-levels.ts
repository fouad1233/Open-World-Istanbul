import type { CombustionId } from './engine-specs.ts';

/**
 * Gain in dB: while idling, added at the redline, added at full load, added when both come together. Measured, not chosen: with these
 * numbers the engine of a car idles at -35 dB, cruises at -34 to -32 and reaches -27 (mean, K-weighted), 11 to 14 dB below the radio.
 * Trucks and motorcycles lie 1 to 2 dB higher, boats and propellers 3 to 8. Measure again after changing `engine-specs.ts` or `combustion.ts`.
 */
export const LEVELS: Record<CombustionId, readonly [idle: number, revs: number, load: number, both: number]> = {
  i3: [-19.4, -11.0, -0.7, 9.9],
  i4: [-19.5, -11.0, -3.6, 11.2],
  i6: [-20.3, -12.7, -3.8, 11.3],
  v6: [-21.5, -12.5, -3.4, 12.8],
  v8: [-20.3, -13.4, -5.2, 14.5],
  v10: [-23.1, -9.6, -1.3, 7.8],
  v12: [-23.3, -9.8, -0.4, 7.5],
  f1: [-27.2, -7.4, 0.6, 5.8],
  diesel: [-21.6, -8.6, -0.8, 5.2],
  truck: [-21.4, -9.6, -1.0, 7.2],
  bus: [-19.0, -9.1, -1.5, 6.8],
  scooter: [-20.2, -8.4, -0.2, 5.2],
  moto: [-20.8, -10.1, -1.3, 8.9],
  outboard: [-15.3, -12.2, -2.8, 8.6],
  'marine-diesel': [-9.7, -6.2, -3.7, 4.4],
  propeller: [-15.7, -8.5, -0.8, 6.9],
};
