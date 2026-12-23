/** Additions of the `rails` module: both directions of every line, and the job that builds the tracks of a tile. */
import type { Vec3 } from '../common.ts';
import type { MeshData } from '../model.ts';
import type { TileSource } from '../tile.ts';

/** The track of one direction of travel. Heights are the rail head, for cable cars the rope. */
export interface RailWay {
  /** `m2` on the way out, `m2:back` on the way back. */
  id: string;
  line: string;
  points: ReadonlyArray<Vec3>;
  length: number;
  /** In the order of travel, `s` in metres on this way. */
  stations: ReadonlyArray<{ name: string; s: number }>;
  /** The way a train takes when it turns round at the end; null on a circle. */
  opposite: string | null;
  /** The real track goes on beyond the map: trains come from and leave to nowhere here. */
  leavesAtStart: boolean;
  leavesAtEnd: boolean;
}

declare module '../world.ts' {
  interface RailService {
    /** All ways of all lines. `lines` holds only the ways out, for maps and lists; `sample` takes the ids of both. */
    readonly ways: ReadonlyMap<string, RailWay>;
    inTunnel(way: string, s: number): boolean;
  }
}

export interface RailTile {
  /** Bed, rails, masts, towers. */
  solid: MeshData | null;
  /** Sleepers and small parts, for the tiles around the camera. */
  detail: MeshData | null;
  /** Seven numbers per piece of wire: from x, y, z, to x, y, z, radius. */
  wires: Float32Array;
  /** Bed as something to walk on, tile-local. */
  bed: { positions: Float32Array; indices: Uint32Array } | null;
  /** x, y of the foot, z, radius, height per mast. */
  masts: Float32Array;
  /** Milliseconds in the worker. */
  ms: number;
}

declare module '../jobs.ts' {
  interface JobMap {
    'rails/tile': {
      in: {
        source: TileSource;
        /** World x, y, z triples of cable car ropes near the tile, both directions one after the other. */
        ropes: Float32Array[];
        /** World x, z pairs of tracks that take their current from a third rail. */
        thirdRail: Float32Array;
      };
      out: RailTile;
    };
  }
}
