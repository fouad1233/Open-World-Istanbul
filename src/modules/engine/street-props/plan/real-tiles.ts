/** Test bench: plans tiles of the compiled map in Node, without a game. */
import { existsSync, readFileSync } from 'node:fs';
import type { TileData, TileKey, WorldIndex } from '@contracts';
import type { CityStreets, PlacedProps } from '@contracts/ext/street-props.ts';
import { parseTileKey } from '@core';
import { insideRing, openRoads, openTile, GROUND, BUILDING_KINDS } from '@kit/world/index.ts';
import { sortCity, streetsFrom, streetsOf } from '../jobs/city.ts';
import { footOf } from '../shapes/build.ts';
import { planTile } from './plan.ts';

const ROOT = new URL('../../../../../public/worlds/istanbul/', import.meta.url);
const read = (file: string): ArrayBuffer => {
  const b = readFileSync(new URL(file, ROOT));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

export const hasMap = existsSync(new URL('roads.owc', ROOT));
export const index = (): WorldIndex => JSON.parse(readFileSync(new URL('index.json', ROOT), 'utf8')) as WorldIndex;
export async function city(): Promise<CityStreets> {
  const roads = await openRoads(read('roads.owc')), squares = sortCity(roads);
  return { ...squares, streets: streetsFrom(roads, roads.names, squares.signals) };
}

export async function planReal(key: TileKey, world: WorldIndex, streets: CityStreets): Promise<{ tile: TileData; props: PlacedProps }> {
  const source = { key, ...parseTileKey(key), bytes: read(`tiles/${key}.owt`), poiTypes: world.poiTypes, patches: [], clears: [], districts: {}, overrides: {} }, tile = await openTile(source);
  return { tile, props: planTile({ source, streets: streetsOf(streets, streets.tiles.indexOf(key)), authored: [], posts: null, municipalities: world.neighbourhoods.map((n) => n.municipality), density: 1 }, tile) };
}

const CARS = new Set(['road', 'road-cobble'].map((id) => GROUND.findIndex((g) => g.id === id)));

/** Props whose foot reaches into a building or onto a carriageway, measured on the polygons of the map and not on the raster of the planner. */
export function misplaced(tile: TileData, props: PlacedProps): Array<{ kind: string; x: number; z: number; where: 'building' | 'road' }> {
  const out: ReturnType<typeof misplaced> = [], { buildings: b, surfaces: s } = tile, roof = BUILDING_KINDS.indexOf('roof');
  const ring = (set: typeof b | typeof s, r: number): Array<[number, number]> => Array.from({ length: set.ringStart[r + 1]! - set.ringStart[r]! }, (_, i) => [set.xz[(set.ringStart[r]! + i) * 2]!, set.xz[(set.ringStart[r]! + i) * 2 + 1]!]);
  const collect = (set: typeof b | typeof s, keep: (p: number) => boolean): Array<{ rings: Array<Array<[number, number]>>; box: number[] }> =>
    Array.from({ length: set.count }, (_, p) => p).filter(keep).map((p) => {
      const rings = Array.from({ length: set.polyStart[p + 1]! - set.polyStart[p]! }, (_, r) => ring(set, set.polyStart[p]! + r)), xs = rings[0]!.map((v) => v[0]), zs = rings[0]!.map((v) => v[1]);
      return { rings, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
    });
  const inside = (set: ReturnType<typeof collect>, x: number, z: number): boolean => set.some(({ rings, box }) => x > box[0]! && z > box[1]! && x < box[2]! && z < box[3]! && insideRing(rings[0]!, x, z) && !rings.slice(1).some((h) => insideRing(h, x, z)));
  const houses = collect(b, (p) => b.kind[p] !== roof && b.minHeight[p]! < 1), roads = collect(s, (p) => CARS.has(s.ground[p]!));
  for (let i = 0; i < props.count; i++) {
    const kind = props.kinds[props.kind[i]!]!, foot = footOf(kind)!, [wx, , wz, yaw] = props.place.subarray(i * 5) as unknown as number[], x = wx! - tile.x, z = wz! - tile.z, c = Math.cos(yaw!), n = Math.sin(yaw!);
    // Things on walls stick to the plane of the wall; lamps on bridges stand above everything.
    if (/wall|awning/.test(kind) || tile.decks.some((d) => near(d.positions, x, z))) continue;
    for (const [u, v] of [[0, 0], [foot.x0, foot.z0], [foot.x1, foot.z0], [foot.x0, foot.z1], [foot.x1, foot.z1]] as const) {
      const px = x + u * c + v * n, pz = z - u * n + v * c, where = inside(houses, px, pz) ? 'building' : inside(roads, px, pz) ? 'road' : null;
      if (!where) continue;
      out.push({ kind, x: wx!, z: wz!, where });
      break;
    }
  }
  return out;
}

function near(p: Float32Array, x: number, z: number): boolean {
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]! - x) < 14 && Math.abs(p[i + 2]! - z) < 14) return true;
  return false;
}
