/** Jobs of the `water` module. */
import type { FarData } from '../tile.ts';

/** Everything the sea knows about the whole city, computed once from the coarse map. */
export interface SeaMapData {
  /** World position of node (0, 0), metres between nodes, nodes per row and rows. */
  x: number;
  z: number;
  cell: number;
  width: number;
  height: number;
  /** RGBA8 per node: exposure to waves, depth, distance to the shore, green water; see `sea-map.ts` for the scales. */
  sea: Uint8Array<ArrayBuffer>;
  /** Half-float RGBA per node of a grid twice as coarse: stream function, unused, current towards x and z in m/s. */
  current: Uint16Array<ArrayBuffer>;
  currentWidth: number;
  currentHeight: number;
  /** One entry per 32 m of coast, `COAST_STRIDE` numbers each; see `coast.ts`. */
  coast: Float32Array<ArrayBuffer>;
}

export interface ShoreInput {
  /** World position of the north-west corner and metres per cell; the window has `size` x `size` cells. */
  x: number;
  z: number;
  cell: number;
  size: number;
  /** Tiles that touch the window: share of sea 0..255, depth in 0.1 m and 1 where the land is a beach. */
  tiles: Array<{ x: number; z: number; cells: number; sea: Uint8Array; depth: Uint8Array; beach?: Uint8Array }>;
  /** Bridge piers standing in the water: x, z, radius. */
  piers: Float32Array;
}

declare module '../jobs.ts' {
  interface JobMap {
    'water/sea-map': { in: { heights: FarData['heights']; buildings: Pick<FarData['buildings'], 'xz' | 'y' | 'height'> }; out: SeaMapData };
    /** RGBA8 per cell: signed distance to the waterline, depth, nearness of a beach, 255 where a tile was loaded. */
    'water/shore': { in: ShoreInput; out: Uint8Array<ArrayBuffer> };
    /** Tiling textures: ripple slopes with their variance, and foam with slow noises. RGBA8. */
    'water/textures': { in: { size: number }; out: { ripples: Uint8Array<ArrayBuffer>; foam: Uint8Array<ArrayBuffer> } };
  }
}
