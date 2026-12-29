/** Jobs of the `buildings` module. */
import type { DistrictStyle } from '../content.ts';
import type { FarData, TileSource } from '../tile.ts';

/** Vertices for `classMaterial('solid')`. */
export interface SolidArrays {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Uint8Array;
  materials: Float32Array;
  indices: Uint32Array;
}

export interface TriangleArrays { positions: Float32Array; indices: Uint32Array }

/** Railings and window bars: quads whose pattern the shader draws. */
export interface RailArrays {
  positions: Float32Array;
  normals: Float32Array;
  /** Metres along and up. */
  uvs: Float32Array;
  /** Colour, and the kind of railing in alpha. */
  colors: Uint8Array;
  indices: Uint32Array;
}

export interface BuildingShell {
  /** 24 numbers per piece of wall, see `shell/wall-rows.ts`. */
  walls: Float32Array;
  roofs: SolidArrays;
  low: number;
  high: number;
  /** Near only: walls and roofs of every 128 m cell, row by row from the north-west. */
  colliders: Array<TriangleArrays | null>;
  /** Lamps under the ceilings of gateways: x, y, z. */
  lamps: Float32Array;
}

interface TileJob {
  source: TileSource;
  /** Style of every neighbourhood of the tile. */
  styles: Readonly<Record<number, DistrictStyle>>;
}

declare module '../jobs.ts' {
  interface JobMap {
    'buildings/shell': { in: TileJob & { level: 'near' | 'mid' }; out: BuildingShell };
    /** What stands out from walls and roofs in one 128 m cell: `main` is seen from 200 m, `fine` from 90 m. */
    'buildings/cell': { in: TileJob & { cell: number }; out: { main: SolidArrays | null; fine: SolidArrays | null; rails: RailArrays | null; low: number; high: number } };
    /** The facade bays as two texture arrays. */
    'buildings/bays': { in: null; out: { size: number; layers: number; paint: Uint8Array<ArrayBuffer>; relief: Uint8Array<ArrayBuffer> } };
    /**
     * Box `order[k]` of the far city in the order it is drawn: by tile, big ones first. `boxes` holds two RGBA texels each;
     * `steps` holds, for every tile, how many of its boxes are still worth drawing at each distance step.
     */
    'buildings/far': {
      in: { buildings: FarData['buildings']; styles: Readonly<Record<number, DistrictStyle>> };
      out: {
        boxes: Float32Array<ArrayBuffer>; order: Uint32Array; steps: Uint32Array; mosques: Float32Array; high: Float32Array;
        /** Highest point of the houses that each step leaves out, per tile and step. */
        rest: Float32Array;
        /** Heights below which no line of sight passes, -Infinity for open ground: 17 per tile, the whole and its 4 x 4 squares. */
        roofs: Float32Array;
      };
    };
  }
}
