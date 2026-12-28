// Written by tools/sounds/pack.mjs: do not edit by hand.

/** Sound id -> file in `public/sounds` and its takes in seconds. */
export const PACK: Record<string, { file: string; rate: number; takes: ReadonlyArray<readonly [at: number, length: number]> }> = {
  'ambience.room': { file: 'pack-ambience', rate: 24000, takes: [[0.06, 5]] },
  'ambience.davul-zurna': { file: 'pack-ambience', rate: 24000, takes: [[5.18, 9.6]] },
  'ambience.street-band': { file: 'pack-ambience', rate: 24000, takes: [[14.9, 9.6]] },
  'ambience.fans': { file: 'pack-ambience', rate: 24000, takes: [[24.62, 9.6]] },
  'ambience.traffic': { file: 'real-ambience', rate: 24000, takes: [[0.06, 12]] },
  'ambience.tower-wind': { file: 'real-ambience', rate: 24000, takes: [[12.18, 11]] },
  'ambience.awning-rain': { file: 'real-ambience', rate: 24000, takes: [[23.3, 7]] },
  'ambience.surf': { file: 'real-ambience', rate: 24000, takes: [[30.42, 16]] },
  'ambience.children': { file: 'real-ambience', rate: 24000, takes: [[46.48, 2.9], [49.44, 2.90002], [52.40004, 2.90002]] },
  'ambience.football': { file: 'real-ambience', rate: 24000, takes: [[55.36008, 4.8], [60.22008, 4.8]] },
  'ambience.church-bell': { file: 'real-ambience', rate: 24000, takes: [[65.08008, 6.4], [71.54008, 6.88173]] },
  'ambience.cheer': { file: 'real-ambience', rate: 24000, takes: [[78.48183, 3.2], [81.74183, 3.2], [85.00183, 3.2]] },
  'ambience.generator': { file: 'real-ambience', rate: 24000, takes: [[88.32183, 3]] },
};
