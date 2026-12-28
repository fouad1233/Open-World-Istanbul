/** Jobs of the `street-props` module: what furnishes the streets, and the lamps of the whole city as points of light. */
import type { ColliderShape, MeshData, ModelLight, ModelSign, RenderClass } from '../model.ts';
import type { AnimationId } from '../characters.ts';
import type { Vec3 } from '../common.ts';
import type { TileSource } from '../tile.ts';
import type { RoadArrays } from './roads.ts';

/** The roads that touch one tile. Column store; world metres. */
export interface TileStreets {
  /** Number of the edge in the road graph. */
  id: Uint32Array;
  from: Uint32Array;
  to: Uint32Array;
  /** Index into `ROAD_CLASSES`. */
  class: Uint8Array;
  /** Lanes from -> to, and back. */
  lanesForward: Uint8Array;
  lanesBackward: Uint8Array;
  width: Float32Array;
  /** `ROAD_FLAGS`. */
  flags: Uint8Array;
  /** Bit 0 = traffic lights at `from`, bit 1 = at `to`. */
  signals: Uint8Array;
  names: string[];
  /** count + 1 entries into the points. */
  start: Uint32Array;
  xz: Float32Array;
  y: Float32Array;
}

/** A prop of a district manifest. World metres. */
export interface AuthoredProp {
  prop: string;
  x: number;
  z: number;
  yaw: number;
  /** Above the ground. */
  y: number;
  scale: number;
}

export interface StreetPropsInput {
  source: TileSource;
  streets: TileStreets;
  authored: AuthoredProp[];
  /** Traffic light posts chosen by the `roads` module; null = the planner finds the places itself. World metres. */
  posts: Array<{ edge: number; direction: 1 | -1; x: number; z: number; yaw: number; lanes: number }> | null;
  /** Municipality by neighbourhood number: `Beyoğlu`. */
  municipalities: readonly string[];
  /** 0..1 share of the furniture that is mere decoration. */
  density: number;
}

/** Props of one tile, sorted by squares of 64 m. */
export interface PlacedProps {
  /** Kinds that occur; `kind` holds the position in this list. */
  kinds: string[];
  count: number;
  kind: Uint16Array;
  /** x, y, z, yaw, scale. World metres. */
  place: Float32Array;
  /** 65 entries: square c (row by row) owns props `cells[c]` to `cells[c + 1]`. */
  cells: Uint32Array;
  /** Texts for the placeholders of a prop. */
  texts: Array<{ prop: number; lines: string[] }>;
  /** Traffic lights: prop, edge, direction (1 = towards `to`, 0 = towards `from`), 1 = shows people when that road stops. */
  signals: Uint32Array;
  ms: number;
}

/** One prop kind, ready for the GPU. */
export interface PropShape {
  kind: string;
  /** Level of detail 0, 1, 2: one mesh per render class. */
  lods: Array<Partial<Record<RenderClass, MeshData>>>;
  signs: ModelSign[];
  lights: ModelLight[];
  colliders: ColliderShape[];
  spots: ReadonlyArray<{ position: Vec3; yaw: number; pose: AnimationId; kind?: string }>;
  min: Vec3;
  max: Vec3;
  /** Metres per second; Infinity = it stops the car. */
  breaksAt: number;
  /** Kilograms. */
  mass: number;
}

/** What the worker finds out about the road graph of the whole city. */
export interface CitySquares {
  /** `TileStreets.signals` of every edge. */
  signals: Uint8Array;
  /** `tx_tz` of every tile with roads; tile t owns edges `edges[edgeStart[t]]` to `edges[edgeStart[t + 1]]`. */
  tiles: string[];
  edgeStart: Uint32Array;
  edges: Uint32Array;
  /** Tile t owns lamps `lampStart[t]` to `lampStart[t + 1]`, in random order. x, y, z, tone (0 warm, 1 neutral, + 2 = strong, + 4 for every 10 cm above the ground). */
  lampStart: Uint32Array;
  lamps: Float32Array<ArrayBuffer>;
}

export interface CityStreets extends CitySquares {
  /** The whole road graph, flags of the nodes folded into the edges. Its arrays are those of the `roads` module. */
  streets: TileStreets;
}

declare module '../jobs.ts' {
  interface JobMap {
    /** The road graph sorted by tile. */
    'street-props/city': { in: Pick<RoadArrays, 'nodes' | 'edges' | 'points'>; out: CitySquares };
    'street-props/tile': { in: StreetPropsInput; out: PlacedProps };
    'street-props/shapes': { in: string[]; out: PropShape[] };
  }
}
