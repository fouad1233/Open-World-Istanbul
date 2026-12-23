/** Small hand-made tiles for tests. */
import type { TileBuildings, TileData } from '@contracts';
import { EDGE, HEIGHT_ROW } from '../world/index.ts';

/** Counter-clockwise on a map: z grows to the south. */
export type Shape = ReadonlyArray<readonly [number, number]>;

/** `slope` = metres the ground rises per metre to the east. */
export function tileWith(shapes: Array<{ p: Shape; edges: number[]; estimate?: number; osm?: number }>, slope = 0): TileData {
  const xz = shapes.flatMap((s) => s.p.flat()), n = shapes.length, starts = shapes.reduce<number[]>((a, s) => [...a, a[a.length - 1] + s.p.length], [0]), f = (v: number): Float32Array => new Float32Array(n).fill(v);
  const buildings: TileBuildings = {
    count: n, polyStart: Uint32Array.from({ length: n + 1 }, (_, i) => i), ringStart: Uint32Array.from(starts), xz: Float32Array.from(xz), edges: Uint8Array.from(shapes.flatMap((s) => s.edges)),
    osm: Float64Array.from(shapes, (s, i) => s.osm ?? 1000 + i), yBase: f(0), yDoor: f(slope * 5), height: f(0), levels: new Uint8Array(n), estimate: Float32Array.from(shapes, (s) => s.estimate ?? 14.4), minHeight: f(0),
    kind: new Uint8Array(n), roof: new Uint8Array(n), roofHeight: f(0), wallColor: new Uint32Array(n), roofColor: new Uint32Array(n), neighbourhood: new Uint16Array(n), name: new Int32Array(n).fill(-1),
  };
  const heights = Float32Array.from({ length: HEIGHT_ROW ** 2 }, (_, k) => ((k % HEIGHT_ROW) - 1) * 4 * slope);
  return { x: 0, z: 0, heights, buildings } as unknown as TileData;
}

/** Streets of terraced houses, 12 m wide and deep, that fill a whole tile. */
export function sampleTile(): TileData {
  const shapes = Array.from({ length: 400 }, (_, i) => {
    const x = 10 + (i % 40) * 12, z = 20 + Math.floor(i / 40) * 48, d = 11 + (i % 5);
    return { p: [[x, z + d], [x + 12, z + d], [x + 12, z], [x, z]] as const, edges: [EDGE.street | (i % 3 ? 0 : EDGE.shops) | EDGE.door, i % 10 === 9 ? 0 : EDGE.party, 0, i % 10 ? EDGE.party : 0], estimate: 6 + (i % 6) * 2.72, osm: 7000 + i * 13 };
  });
  return tileWith(shapes, 0.05);
}
