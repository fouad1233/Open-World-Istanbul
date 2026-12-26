// Written by tools/sounds/cut.py: do not edit by hand.
import type { Take } from './takes-types.ts';

/** File in `public/sounds` -> its engine loops, slowest first. */
export const ENGINE_TAKES: Record<string, readonly Take[]> = {
  i3: [{ rpm: 850, at: 0.12, length: 2.7615 }, { rpm: 1428, at: 3.1715, length: 2.772719 }, { rpm: 2878, at: 6.23422, length: 1.72325 }, { rpm: 3960, at: 8.24747, length: 0.72725 }, { rpm: 6070, at: 9.26472, length: 0.441531 }],
  i4: [{ rpm: 800, at: 0.12, length: 2.558562 }, { rpm: 1392, at: 2.96856, length: 2.197625 }, { rpm: 2159, at: 5.45619, length: 1.72325 }, { rpm: 2970, at: 7.46944, length: 0.72725 }, { rpm: 4552, at: 8.48669, length: 0.441531 }],
  i6: [{ rpm: 771, at: 0.12, length: 2.70025 }, { rpm: 2224, at: 3.11025, length: 1.007156 }, { rpm: 3409, at: 4.40741, length: 2.998281 }, { rpm: 5036, at: 7.69569, length: 0.981 }, { rpm: 7479, at: 8.96669, length: 0.815562 }],
  v6: [{ rpm: 750, at: 0.12, length: 2.429688 }, { rpm: 1454, at: 2.83969, length: 1.936625 }, { rpm: 2224, at: 5.06631, length: 1.007156 }, { rpm: 3438, at: 6.36347, length: 1.166969 }, { rpm: 5036, at: 7.82044, length: 0.981 }, { rpm: 7479, at: 9.09144, length: 0.815562 }],
  v8: [{ rpm: 680, at: 0.12, length: 2.507406 }, { rpm: 1322, at: 2.91741, length: 1.936625 }, { rpm: 1938, at: 5.14403, length: 1.651 }, { rpm: 3033, at: 7.08503, length: 1.166969 }, { rpm: 4280, at: 8.542, length: 0.981 }, { rpm: 5984, at: 9.813, length: 0.815562 }],
  v10: [{ rpm: 901, at: 0.12, length: 2.70025 }, { rpm: 2427, at: 3.11025, length: 1.166969 }, { rpm: 3273, at: 4.56722, length: 0.981 }, { rpm: 4862, at: 5.83822, length: 0.815562 }],
  diesel: [{ rpm: 835, at: 0.12, length: 2.146438 }, { rpm: 1799, at: 2.55644, length: 1.667563 }, { rpm: 2355, at: 4.514, length: 1.68175 }, { rpm: 3109, at: 6.48575, length: 1.042188 }],
  truck: [{ rpm: 586, at: 0.12, length: 2.557313 }, { rpm: 1091, at: 2.96731, length: 1.358219 }],
  bus: [{ rpm: 630, at: 0.12, length: 2.915344 }, { rpm: 1296, at: 3.32534, length: 1.681188 }],
  moto: [{ rpm: 1267, at: 0.12, length: 2.332625 }, { rpm: 2729, at: 2.74263, length: 1.714813 }, { rpm: 4571, at: 4.74744, length: 2.677719 }, { rpm: 5487, at: 7.71516, length: 0.830969 }],
  scooter: [{ rpm: 1742, at: 0.12, length: 2.687094 }, { rpm: 2720, at: 3.09709, length: 1.654219 }, { rpm: 3953, at: 5.04131, length: 1.654562 }, { rpm: 5542, at: 6.98588, length: 0.692875 }],
  outboard: [{ rpm: 1100, at: 0.12, length: 2.759406 }, { rpm: 4453, at: 3.16941, length: 2.970813 }],
  marine: [{ rpm: 330, at: 0.12, length: 2.751 }, { rpm: 580, at: 3.161, length: 2.621688 }],
  propeller: [{ rpm: 1337, at: 0.12, length: 1.989969 }, { rpm: 2178, at: 2.39997, length: 2.534875 }],
  rotor: [{ rpm: 350, at: 0.12, length: 4.958094 }],
};

/** Sound id -> file and its takes. */
export const OTHER_TAKES: Record<string, { file: string; takes: readonly Take[] }> = {
  'vehicle.door-close': { file: 'cabin', takes: [{ at: 0.03, length: 0.53 }, { at: 0.7, length: 0.55 }, { at: 1.39, length: 0.55 }] },
  'vehicle.gear': { file: 'cabin', takes: [{ at: 2.08, length: 0.53 }, { at: 2.75, length: 0.75 }, { at: 3.64, length: 0.6 }, { at: 4.38, length: 0.48 }] },
  'vehicle.handbrake': { file: 'cabin', takes: [{ at: 5.0, length: 0.66 }] },
  'vehicle.starter': { file: 'cabin', takes: [{ at: 5.8, length: 1.18 }] },
  'horn.car': { file: 'street', takes: [{ at: 0.12, length: 0.354906 }] },
  'tyre.skid': { file: 'street', takes: [{ at: 0.76491, length: 1.44 }] },
  'vehicle.air-brake': { file: 'street', takes: [{ at: 2.40491, length: 1.5 }] },
};
