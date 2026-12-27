/** Jobs of the `vegetation` module. */
import type { FarData, TileSource } from '../tile.ts';

/** Plants in blocks of 64, ready for the GPU: x, y, z in world metres and a packed number (`instance.ts`); unused places have -1. */
export interface PlantBlocks {
  data: Float32Array;
  /** Five numbers per block: middle x, y, z, radius of the ball around it, lowest rank in it. */
  bounds: Float32Array;
  /** Plants without the unused places. */
  count: number;
}

declare module '../jobs.ts' {
  interface JobMap {
    /** All plant shapes at LOD 0 and 1 as vertices for the shader, and their measured size (height, radius). */
    'vegetation/shapes': { in: null; out: { vertices: Uint32Array; sizes: Float32Array } };
    /** Plants of one tile: `base` for both rings, `extra` only near the player. `paved`: 1 m cells where nothing grows. */
    'vegetation/tile': { in: { source: TileSource; density: number }; out: { base: PlantBlocks; extra: PlantBlocks; paved: Uint8Array } };
    /** Woods outside the loaded tiles, cut at tile borders; `tiles` = tx, tz per block. */
    'vegetation/far': { in: Pick<FarData, 'heights' | 'ground'> & { spacing: number }; out: PlantBlocks & { tiles: Int16Array } };
  }
}
