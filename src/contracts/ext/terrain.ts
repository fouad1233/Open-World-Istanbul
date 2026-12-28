/** Service and jobs of the `terrain` module. */
import type { FarData, TileSource } from '../tile.ts';

export interface TerrainService {
  /**
   * How the ground of a class looks at a place, for what grows out of it: brightness 0..1 around one half, straw 0..1, bare soil 0..1
   * into `out`. The same patches as in the shader of the ground.
   */
  meadow(ground: number, x: number, z: number, out: Float32Array): void;
}

declare module '../services.ts' {
  interface ServiceMap { terrain: TerrainService }
}
declare module '../jobs.ts' {
  interface JobMap {
    /** Shading data of one tile: 131 x 131 pairs of height and moves at the edge of the sea (`terrain/shore.ts`), 129 x 129 normals (half floats), 256 x 256 colours, lowest and highest point, and the cells that are paved although the map calls them grass (`slivers`). */
    'terrain/tile': { in: TileSource; out: { heights: Float32Array; normals: Uint16Array; tint: Uint8Array; low: number; high: number; slivers: Uint32Array } };
    /** Ground for bodies at a quay: 129 x 129 heights without the cells at the wall, and those cells as triangles. */
    'terrain/shore': { in: TileSource; out: { heights: Float32Array; positions: Float32Array; indices: Uint32Array } | null };
    /** Terrain of the whole city plus the noise texture that all ground shaders share. */
    'terrain/far': {
      in: Pick<FarData, 'heights' | 'ground'>;
      out: {
        surface: { cell: number; x: number; z: number; width: number; height: number; heights: Float32Array; normals: Uint16Array; tint: Uint8Array; tintWidth: number; tintHeight: number };
        noise: Uint8Array;
      };
    };
  }
}
