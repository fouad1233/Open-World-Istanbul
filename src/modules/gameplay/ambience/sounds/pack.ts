// Written by tools/sounds/pack.mjs: do not edit by hand.

/** Sound id -> file in `public/sounds` and its takes in seconds. */
export const PACK: Record<string, { file: string; rate: number; takes: ReadonlyArray<readonly [at: number, length: number]> }> = {
  'ambience.traffic': { file: 'pack-ambience', rate: 24000, takes: [[0.06, 9]] },
  'ambience.tower-wind': { file: 'pack-ambience', rate: 24000, takes: [[9.18, 11]] },
  'ambience.awning-rain': { file: 'pack-ambience', rate: 24000, takes: [[20.3, 7]] },
  'ambience.surf': { file: 'pack-ambience', rate: 24000, takes: [[27.42, 12]] },
  'ambience.room': { file: 'pack-ambience', rate: 24000, takes: [[39.54, 5]] },
  'ambience.market-cry': { file: 'pack-ambience', rate: 24000, takes: [[44.6, 2.2], [46.86, 2.2], [49.12, 2.2], [51.38, 2.2], [53.64, 2.2]] },
  'ambience.children': { file: 'pack-ambience', rate: 24000, takes: [[55.9, 3], [58.96, 3], [62.02, 3]] },
  'ambience.football': { file: 'pack-ambience', rate: 24000, takes: [[65.08, 5.5]] },
  'ambience.church-bell': { file: 'pack-ambience', rate: 24000, takes: [[70.64, 4.5]] },
  'ambience.davul-zurna': { file: 'pack-ambience', rate: 24000, takes: [[75.26, 9.6]] },
  'ambience.street-band': { file: 'pack-ambience', rate: 24000, takes: [[84.98, 9.6]] },
  'ambience.fans': { file: 'pack-ambience', rate: 24000, takes: [[94.7, 9.6]] },
  'ambience.cheer': { file: 'pack-ambience', rate: 24000, takes: [[104.36, 3.5]] },
  'ambience.generator': { file: 'pack-ambience', rate: 24000, takes: [[107.98, 3]] },
};
