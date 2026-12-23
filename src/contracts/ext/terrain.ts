/** Jobs of the `terrain` module. */
import type { FarData, TileSource } from '../tile.ts';

declare module '../jobs.ts' {
  interface JobMap {
    /** Shading data of one tile: 129 x 129 normals (half floats), 256 x 256 colours, lowest and highest point. */
    'terrain/tile': { in: TileSource; out: { normals: Uint16Array; tint: Uint8Array; low: number; high: number } };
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
