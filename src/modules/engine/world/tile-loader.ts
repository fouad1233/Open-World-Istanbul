import type { JobService, TileData, TileKey, TileSource } from '@contracts';
import type { TileIndexData } from '@contracts/ext/world.ts';
import { parseTileKey } from '@core';
import type { WorldFiles } from './world-files.ts';
import type { Zones } from './zones.ts';

/** A tile on the main thread: the file for the workers, the decoded data, the lookup tables. */
export interface LoadedTile {
  source: TileSource;
  data: TileData;
  index: TileIndexData;
}

export type LoadTile = (key: TileKey, opts: { priority: number; signal: AbortSignal }) => Promise<LoadedTile>;

/** Download, corrections from the district manifests, decoding in a worker. */
export function tileLoader(files: WorldFiles, zones: Zones, jobs: JobService, poiTypes: readonly string[]): LoadTile {
  return async (key, opts) => {
    const [bytes, edits] = await Promise.all([files.tile(key, opts.signal), zones.edits(key)]);
    opts.signal.throwIfAborted();
    const source: TileSource = { key, ...parseTileKey(key), bytes, poiTypes, ...edits };
    return { source, ...(await jobs.run('world/open', source, opts)) };
  };
}
