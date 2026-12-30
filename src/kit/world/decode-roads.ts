import type { RoadClass } from '@contracts';
import measured from '../../../worlds/istanbul/measured.json' with { type: 'json' };
import world from '../../../worlds/istanbul/world.json' with { type: 'json' };
import { openColumns } from '../../core/columns/columns.ts';
import { ROAD_CLASSES } from './tables.ts';

/** Bits of `RoadData.edges.flags`. */
export const ROAD_FLAGS = { bridge: 1, tunnel: 2, roundabout: 4, link: 8, cars: 16, pedestrians: 32, inside: 64 } as const;
/** Bits of `RoadData.nodes.flags`. */
export const NODE_FLAGS = { signals: 1, worldEdge: 2 } as const;

/** `roads.owc`: junctions and dead ends are nodes, the pieces of road between them edges. World metres. */
export interface RoadData {
  nodes: { count: number; /** x, z pairs. */ xz: Float32Array; /** `NODE_FLAGS`. */ flags: Uint8Array };
  /** Column store: value i belongs to edge i. */
  edges: {
    count: number;
    from: Uint32Array;
    to: Uint32Array;
    /** Index into `ROAD_CLASSES`. */
    class: Uint8Array;
    lanesForward: Uint8Array;
    lanesBackward: Uint8Array;
    /** km/h. */
    speed: Uint8Array;
    /** Kerb to kerb. */
    width: Float32Array;
    /** `ROAD_FLAGS`. */
    flags: Uint8Array;
    /** Index into `names`; 0 = no name. */
    name: Uint32Array;
    /** OSM way. */
    osm: Uint32Array;
    /** count + 1 entries: edge e owns points `start[e]` to `start[e + 1]`, both ends included. */
    start: Uint32Array;
  };
  points: { count: number; /** x, z pairs. */ xz: Float32Array; /** Driven surface. */ y: Float32Array };
  names: readonly string[];
}

export const roadClass = (roads: RoadData, edge: number): RoadClass => ROAD_CLASSES[roads.edges.class[edge]];

/** What somebody measured on the spot. The map compiler reads the same file (`owi_geo/measured.py`), so paving and lanes agree without a new `roads.owc`. */
const WIDTHS: Readonly<Record<string, number>> = measured.widths;
const local = ([lat, lon]: number[]): [number, number] => [(lon - world.origin[1]) * world.metresPerDegree.lon, (world.origin[0] - lat) * world.metresPerDegree.lat];
const POINTS = measured.points.map((p) => ({ from: local(p.from), to: local(p.to) }));

/** Puts the points of streets that the map has in a wrong place where they were measured. */
function move(xz: Float32Array): Float32Array {
  for (const { from: [x, z], to } of POINTS) for (let i = 0; i < xz.length; i += 2) if (Math.abs(xz[i] - x) < 0.3 && Math.abs(xz[i + 1] - z) < 0.3) xz.set(to, i);
  return xz;
}

/** `roads.owc` -> typed arrays that can be handed to a worker as they are. */
export async function openRoads(bytes: ArrayBuffer): Promise<RoadData> {
  const c = await openColumns<{ v: number; names: string[] }>(bytes);
  const u8 = (name: string): Uint8Array => c.get(name) as Uint8Array, u32 = (name: string): Uint32Array => c.get(name) as Uint32Array;
  const size = c.get('e.size'), count = size.length, start = new Uint32Array(count + 1);
  for (let e = 0; e < count; e++) start[e + 1] = start[e] + size[e];
  const osm = u32('e.osm'), width = c.floats('e.width').map((w, e) => WIDTHS[osm[e]] ?? w);
  return {
    nodes: { count: c.get('n.flags').length, xz: move(c.floats('n.xz')), flags: u8('n.flags') },
    edges: {
      count, start, from: u32('e.from'), to: u32('e.to'), class: u8('e.class'), lanesForward: u8('e.lanesF'), lanesBackward: u8('e.lanesB'),
      speed: u8('e.speed'), width, flags: u8('e.flags'), name: u32('e.name'), osm,
    },
    points: { count: start[count], xz: move(c.floats('pt.xz')), y: c.floats('pt.y') },
    names: c.meta.names,
  };
}
