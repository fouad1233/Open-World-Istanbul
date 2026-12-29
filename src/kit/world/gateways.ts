/** Streets that run through houses: puts `gateways.json` (`tools/geo/gateways.ts`) into a decoded tile. */
import type { PolygonSet, TileBuildings, TileData, WorldIndex } from '@contracts';
import type { StreetHouse, TileOpenings } from '@contracts/ext/gateways.ts';
import { paintPolygons } from './paint.ts';
import { EDGE, groundIndex } from './tables.ts';

/** Changes whenever the map does: the list of gateways only fits the map it was made from. */
export function stampOf(index: Pick<WorldIndex, 'tiles'>, roadBytes: number): string {
  let hash = 2166136261;
  const add = (v: number): void => void (hash = Math.imul(hash ^ v, 16777619));
  for (const [key, t] of Object.entries(index.tiles).sort(([a], [b]) => (a < b ? -1 : 1))) {
    for (let i = 0; i < key.length; i++) add(key.charCodeAt(i));
    add(t.bytes);
    add(t.buildings);
  }
  add(roadBytes);
  return (hash >>> 0).toString(16);
}

/** Footprints with openings or set back from the street, the paving below, places moved to the walls that are left. */
export function openHouses(tile: TileData, { houses, out, lay, lids }: TileOpenings): TileData {
  const b = tile.buildings, place = new Map<number, number>();
  for (let i = 0; i < b.count; i++) place.set(b.osm[i]!, i);
  const changed = new Map(houses.flatMap((h) => (place.has(h.osm) ? [[place.get(h.osm)!, h] as const] : [])));

  const ground = Uint8Array.from(tile.ground), gone = out.flatMap((osm) => place.get(osm) ?? []), paving = setOf(lay.map((l) => [l.slice(1)]));
  if (gone.length) paintPolygons(ground, setOf(gone.map((p) => ringsOf(b, p))), () => 0, groundIndex('yard'));
  paintPolygons(ground, paving, (p) => lay[p]![0]!);

  const buildings = changed.size ? refit(b, changed) : b;
  return {
    ...tile, ground, buildings,
    surfaces: { ...joined(tile.surfaces, paving), ground: Uint8Array.from([...tile.surfaces.ground, ...lay.map((l) => l[0]!)]) },
    decks: lids.length ? tile.decks.filter((d) => d.kind !== 'lid' || !lids.includes(d.osm)) : tile.decks,
    pois: tile.pois.map((p) => {
      const house = changed.get(p.building), at = house && toWall(house, p.x - tile.x, p.z - tile.z);
      return at ? { ...p, x: tile.x + at.x, z: tile.z + at.z, yaw: at.yaw } : p;
    }),
    gates: [...changed].flatMap(([building, h]) => h.gates.map((g) => ({ ...g, building }))),
  };
}

const ringsOf = (b: PolygonSet, p: number): number[][] => Array.from({ length: b.polyStart[p + 1]! - b.polyStart[p]! }, (_, k) => Array.from(b.xz.subarray(b.ringStart[b.polyStart[p]! + k]! * 2, b.ringStart[b.polyStart[p]! + k + 1]! * 2)));

/** Polygons as lists of rings of x, z pairs -> the flat form of the tiles. */
function setOf(polygons: ReadonlyArray<ReadonlyArray<readonly number[]>>): PolygonSet {
  const polyStart = [0], ringStart = [0], xz: number[] = [];
  for (const rings of polygons) {
    for (const r of rings) {
      for (const v of r) xz.push(v);
      ringStart.push(xz.length / 2);
    }
    polyStart.push(ringStart.length - 1);
  }
  return { count: polygons.length, polyStart: Uint32Array.from(polyStart), ringStart: Uint32Array.from(ringStart), xz: Float32Array.from(xz) };
}

function joined(a: PolygonSet, b: PolygonSet): PolygonSet {
  const rings = a.ringStart.length - 1, corners = a.xz.length / 2, xz = new Float32Array(a.xz.length + b.xz.length);
  xz.set(a.xz);
  xz.set(b.xz, a.xz.length);
  return { count: a.count + b.count, polyStart: Uint32Array.from([...a.polyStart, ...b.polyStart.subarray(1)].map((v, i) => (i > a.count ? v + rings : v))), ringStart: Uint32Array.from([...a.ringStart, ...b.ringStart.subarray(1)].map((v, i) => (i > rings ? v + corners : v))), xz };
}

function refit(b: TileBuildings, changed: ReadonlyMap<number, StreetHouse>): TileBuildings {
  const edges: number[] = [], polygons = Array.from({ length: b.count }, (_, p) => {
    const house = changed.get(p);
    if (house) return house.rings.map((r) => r.filter((v, i) => i % 3 < 2 || (edges.push(v), false)));
    for (let v = b.ringStart[b.polyStart[p]!]!; v < b.ringStart[b.polyStart[p + 1]!]!; v++) edges.push(b.edges[v]!);
    return ringsOf(b, p);
  });
  return { ...b, ...setOf(polygons), edges: Uint8Array.from(edges) };
}

/** Metres a door keeps from the corner of a wall, and how far off a wall a place may lie. */
const CORNER = 0.8, OFF = 0.35;

/** Nearest wall for a place whose own wall moved back or became an opening; undefined = it can stay. */
function toWall({ rings }: StreetHouse, x: number, z: number): { x: number; z: number; yaw: number } | undefined {
  let best: { x: number; z: number; yaw: number } | undefined, least = Infinity, near = Infinity, open = false;
  for (const r of rings) for (let i = 0; i < r.length; i += 3) {
    const j = (i + 3) % r.length, ax = r[i]!, az = r[i + 1]!, dx = r[j]! - ax, dz = r[j + 1]! - az, l = Math.hypot(dx, dz) || 1, s = ((x - ax) * dx + (z - az) * dz) / l, gap = (t: number): number => Math.hypot(ax + (dx * t) / l - x, az + (dz * t) / l - z), hole = (r[i + 2]! & EDGE.open) !== 0;
    const straight = gap(Math.min(l, Math.max(0, s)));
    if (straight < near) [near, open] = [straight, hole];
    if (hole) continue;
    const m = Math.min(CORNER, l / 2), t = Math.min(l - m, Math.max(m, s)), d = gap(t);
    if (d < least) [best, least] = [{ x: ax + (dx * t) / l, z: az + (dz * t) / l, yaw: Math.atan2(dz, -dx) }, d];
  }
  return open || near > OFF ? best : undefined;
}
