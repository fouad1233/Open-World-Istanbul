/** Jobs of the `streets` module. */
import type { TileSource } from '../tile.ts';

/** One mesh of a tile, tile-local metres. */
export interface StreetMesh {
  positions: Float32Array;
  /** Four signed bytes per vertex, the last one unused. */
  normals: Int8Array;
  /** Metres. */
  uvs: Float32Array;
  /** Four bytes per vertex whose meaning depends on the material. */
  data: Uint8Array;
  indices: Uint32Array;
  /** Indices that count at any distance; the rest is detail for the tiles around the camera. */
  base: number;
  /** Material number of the shared `solid` class. */
  materials?: Float32Array;
}

/** Something to collide with in one square of the tile. */
export interface StreetCell {
  /** Middle of the cell, tile-local. */
  x: number;
  z: number;
  positions: Float32Array;
  indices: Uint32Array;
  /** Nine numbers per box: centre, half sizes, pitch, yaw, spare. */
  boxes: Float32Array;
}

/** A piece of street that runs over a bridge: gives decks their lanes and sidewalks. World metres. */
export interface BridgeWay {
  /** x, y, z triples of the middle of the carriageway. */
  points: Float32Array;
  width: number;
  forward: number;
  backward: number;
  fast: boolean;
}

export interface StreetTile {
  /** Paving, kerbs, decks, stairs. */
  ground: StreetMesh | null;
  /** Paint, tram rails, manholes, stains: blended over the ground. */
  marks: StreetMesh | null;
  /** Walls, parapets, piers, posts. */
  solid: StreetMesh | null;
  /** Bars and wire mesh, partly transparent. */
  screens: StreetMesh | null;
  /** Bridge decks and boxes of walls and parapets: nobody may fall through them, however far away. Squares of 128 m. */
  firm: StreetCell[];
  /** Sidewalks and stairs: a few centimetres that matter only near the player. Squares of 64 m. */
  raised: StreetCell[];
  /** Milliseconds in the worker, for the F3 panel. */
  ms: number;
}

declare module '../jobs.ts' {
  interface JobMap {
    'streets/tile': { in: { source: TileSource; bridges: BridgeWay[] }; out: StreetTile };
  }
}
