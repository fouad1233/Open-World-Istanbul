/** Places in the sprite sheet: 8 columns, 4 rows. Shared by the painter (worker) and the materials. */
export const COLUMNS = 8;
export const ROWS = 4;

export const CELL = {
  billow: 0, billowCount: 4,
  wisp: 4, wispCount: 2,
  flame: 6, flameCount: 2,
  splash: 8, splashCount: 2,
  glow: 10, muzzle: 11, streak: 12, dot: 13, drop: 14, droplets: 15,
  leaf: 16, leafCount: 2,
  paper: 18, shard: 19, rubble: 20, star: 21,
  bullet: 24, scorch: 25, blood: 26, bloodCount: 2, oil: 28,
} as const;
