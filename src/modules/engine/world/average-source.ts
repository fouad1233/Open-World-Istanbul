import type { JobService, WorldIndex } from '@contracts';
import type { WorldFiles } from './world-files.ts';
import type { AverageFn } from './zones.ts';

/** Loads the tiles under a shape and lets a worker take the mean; tiles without a file are sea and do not count. */
export function averageOf(files: WorldFiles, jobs: JobService, index: WorldIndex): AverageFn {
  return async (keys, shape) => {
    const tiles = await Promise.all(keys.filter((k) => index.tiles[k]).map((k) => files.tile(k)));
    const [mean] = await jobs.run('world/averages', { tiles, shapes: [shape] }, { priority: 200 });
    return mean;
  };
}
