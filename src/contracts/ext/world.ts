/** Additions of the `world` module. */
import type { Unsubscribe } from '../common.ts';
import type { FarData, LocalPatch, TileData, TileSource } from '../tile.ts';

/** Lookup tables for one tile, made in a worker; `src/modules/engine/world/tile-index.ts` reads them. */
export interface TileIndexData {
  /** North-west corner of the grid in tile-local metres; footprints may reach beyond the tile. */
  x: number;
  z: number;
  columns: number;
  rows: number;
  /** Buildings of cell c: `buildings[buildingStart[c]]` up to `buildingStart[c + 1]`. */
  buildingStart: Uint32Array;
  buildings: Uint32Array;
  /** Same for deck triangles, numbers into `deckTriangles`. */
  deckStart: Uint32Array;
  decks: Uint32Array;
  /** ax ay az bx by bz cx cy cz, tile-local. */
  deckTriangles: Float32Array;
  /** 16 x 16 cells of 32 m. */
  poiStart: Uint32Array;
  pois: Uint32Array;
}

/** Ground that is not in the map tiles. Asked very often: no rays, no allocation. */
export interface FloorSource {
  /** Walkable height, -Infinity where the source has nothing to say. */
  height(x: number, z: number): number;
  /** A wall, a column, a closed building. */
  blocked(x: number, z: number): boolean;
}

declare module '../world.ts' {
  interface WorldService {
    /** From now on `surfaceHeight` and `isInsideBuilding` know this ground too. */
    addFloor(source: FloorSource): Unsubscribe;
    /** Asked by `prepare`: somebody will stand at this place in a moment. The curtain waits a few seconds for what the answer promises. */
    onArrival(prepare: (x: number, z: number) => Promise<void>): Unsubscribe;
  }
}
declare module '../tile.ts' {
  interface TileView {
    /** Give it to `jobs.run` and `jobs.main`, so the nearest tiles are finished first. */
    readonly priority?: number;
  }
}
declare module '../jobs.ts' {
  interface JobMap {
    /** Decodes a tile, applies the corrections and builds the lookup tables. */
    'world/open': { in: TileSource; out: { data: TileData; index: TileIndexData } };
    'world/far': { in: ArrayBuffer; out: FarData };
    /** Mean height of the uncorrected terrain inside each shape. */
    'world/averages': { in: { tiles: ArrayBuffer[]; shapes: Array<Pick<LocalPatch, 'circle' | 'polygon'>> }; out: number[] };
    /** One tile, or the far picture, of the invented city that stands in until the real map is compiled. */
    'world/synthetic': { in: { tx: number; tz: number } | 'far'; out: ArrayBuffer };
  }
}
