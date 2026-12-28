import type { CitySquares, CityStreets, TileStreets } from '@contracts/ext/street-props.ts';
import { hash2 } from '@core';
import { defineJob } from '@core/jobs/index.ts';
import { NODE_FLAGS, TILE_SIZE, type RoadData } from '@kit/world/index.ts';
import { lampPlaces } from '../plan/lines.ts';

export default defineJob<'street-props/city'>(async (roads) => {
  const output = sortCity(roads);
  return { output, transfer: Object.values(output).flatMap((a) => (ArrayBuffer.isView(a) ? [a.buffer as ArrayBuffer] : [])) };
});

/** Metres around a tile whose roads still matter: signs and lamps stand beside the road. */
const MARGIN = 14;

/** The road graph as this module reads it: the same arrays, nothing copied. */
export function streetsFrom({ edges, points }: Pick<RoadData, 'edges' | 'points'>, names: readonly string[], signals: Uint8Array): TileStreets {
  return {
    id: Uint32Array.from({ length: edges.count }, (_, e) => e), from: edges.from, to: edges.to, class: edges.class, lanesForward: edges.lanesForward, lanesBackward: edges.lanesBackward,
    width: edges.width, flags: edges.flags, signals, names: Array.from(edges.name, (n) => names[n] ?? ''), start: edges.start, xz: points.xz, y: points.y,
  };
}

export function sortCity({ nodes, edges, points }: Pick<RoadData, 'nodes' | 'edges' | 'points'>): CitySquares {
  const { count } = edges, signals = new Uint8Array(count);
  for (let e = 0; e < count; e++) signals[e] = (nodes.flags[edges.from[e]!]! & NODE_FLAGS.signals ? 1 : 0) | (nodes.flags[edges.to[e]!]! & NODE_FLAGS.signals ? 2 : 0);
  const streets = streetsFrom({ edges, points }, [], signals);
  const byTile = new Map<string, { edges: number[]; lamps: number[] }>();
  const tile = (tx: number, tz: number): { edges: number[]; lamps: number[] } => {
    const key = `${tx}_${tz}`;
    let t = byTile.get(key);
    if (!t) byTile.set(key, (t = { edges: [], lamps: [] }));
    return t;
  };
  for (let e = 0; e < count; e++) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let p = edges.start[e]!; p < edges.start[e + 1]!; p++) {
      const x = points.xz[p * 2]!, z = points.xz[p * 2 + 1]!;
      [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
    }
    const i = (v: number): number => Math.floor(v / TILE_SIZE);
    for (let tz = i(z0 - MARGIN); tz <= i(z1 + MARGIN); tz++) for (let tx = i(x0 - MARGIN); tx <= i(x1 + MARGIN); tx++) tile(tx, tz).edges.push(e);
    const row = lampPlaces(streets, e);
    if (row) for (const p of row.places) {
      const out = (edges.width[e]! / 2 + 0.6) * p.side, x = p.x - p.dz * out, z = p.z + p.dx * out;
      tile(i(x), i(z)).lamps.push(x, p.y + row.row.height, z, (row.row.strong ? 3 : hash2(Math.round(x / 90), Math.round(z / 90), 3) < 0.7 ? 0 : 1) + 4 * Math.round(row.row.height * 10));
    }
  }
  const all = [...byTile.values()], edgeStart = new Uint32Array(all.length + 1), lampStart = new Uint32Array(all.length + 1);
  all.forEach((t, k) => {
    edgeStart[k + 1] = edgeStart[k]! + t.edges.length;
    lampStart[k + 1] = lampStart[k]! + t.lamps.length / 4;
  });
  const lamps = new Float32Array(lampStart[all.length]! * 4);
  all.forEach((t, k) => {
    const n = t.lamps.length / 4, order = Array.from({ length: n }, (_, l) => l).sort((a, b) => hash2(a, k, 7) - hash2(b, k, 7));
    order.forEach((l, to) => lamps.set(t.lamps.slice(l * 4, l * 4 + 4), (lampStart[k]! + to) * 4));
  });
  return { signals, tiles: [...byTile.keys()], edgeStart, edges: Uint32Array.from(all.flatMap((t) => t.edges)), lampStart, lamps };
}

/** The roads of one tile, small enough to send to a worker. */
export function streetsOf({ streets: s, edges, edgeStart }: Pick<CityStreets, 'streets' | 'edges' | 'edgeStart'>, tile: number): TileStreets {
  const own = tile < 0 ? new Uint32Array(0) : edges.slice(edgeStart[tile], edgeStart[tile + 1]), start = new Uint32Array(own.length + 1);
  own.forEach((e, i) => (start[i + 1] = start[i]! + s.start[e + 1]! - s.start[e]!));
  const xz = new Float32Array(start[own.length]! * 2), y = new Float32Array(start[own.length]!);
  own.forEach((e, i) => {
    xz.set(s.xz.subarray(s.start[e]! * 2, s.start[e + 1]! * 2), start[i]! * 2);
    y.set(s.y.subarray(s.start[e], s.start[e + 1]), start[i]);
  });
  const u8 = (a: Uint8Array): Uint8Array => Uint8Array.from(own, (e) => a[e]!), u32 = (a: Uint32Array): Uint32Array => Uint32Array.from(own, (e) => a[e]!);
  return {
    id: own, from: u32(s.from), to: u32(s.to), class: u8(s.class), lanesForward: u8(s.lanesForward), lanesBackward: u8(s.lanesBackward), width: Float32Array.from(own, (e) => s.width[e]!),
    flags: u8(s.flags), signals: u8(s.signals), names: Array.from(own, (e) => s.names[e]!), start, xz, y,
  };
}
