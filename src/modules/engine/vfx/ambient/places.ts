import type { TileData, TileLayer, TileKey, WorldService } from '@contracts';
import { hash2 } from '@core';
import { BUILDING_KINDS, centre, TREE_KINDS } from '@kit/world/index.ts';

export type PlaceKind = 'chimney' | 'fountain' | 'bakery' | 'tree';
export const PLACE_KINDS: readonly PlaceKind[] = ['chimney', 'fountain', 'bakery', 'tree'];

/** x, y, z in world metres, one after another. */
type Points = Record<PlaceKind, Float32Array>;

const HOMES = new Set(['yes', 'apartments', 'house', 'residential', 'hotel']);
const CHIMNEY_SHARE = 0.16;
/** Square metres of a basin with a jet; larger water is a pond. */
const BASIN: readonly [number, number] = [3, 700];

/** Finds the spots of a tile where something smokes, steams or splashes. Pure; heights come from the caller. */
export function placesOf(tile: TileData, ground: (x: number, z: number) => number): Points {
  const lists: Record<PlaceKind, number[]> = { chimney: [], fountain: [], bakery: [], tree: [] }, b = tile.buildings;
  for (let i = 0; i < b.count; i++) {
    if (!HOMES.has(BUILDING_KINDS[b.kind[i]!]!) || hash2(b.osm[i]! % 2147483647, 77) > CHIMNEY_SHARE) continue;
    const [x, z] = centre(b, i), height = b.height[i]! || b.estimate[i]!;
    if (height > 24) continue;
    lists.chimney.push(tile.x + x, b.yDoor[i]! + height + b.roofHeight[i]! + 1.1, tile.z + z);
  }
  for (let i = 0; i < tile.ponds.count; i++) {
    const area = outlineArea(tile.ponds, i);
    if (area < BASIN[0] || area > BASIN[1]) continue;
    const [x, z] = centre(tile.ponds, i);
    lists.fountain.push(tile.x + x, tile.ponds.level[i]!, tile.z + z);
  }
  for (const p of tile.pois) {
    if (p.type !== 'shop.bakery' && p.type !== 'shop.pastry') continue;
    lists.bakery.push(p.x - Math.sin(p.yaw) * 0.25, ground(p.x, p.z) + 2.6, p.z - Math.cos(p.yaw) * 0.25);
  }
  const t = tile.trees;
  for (let i = 0; i < t.count; i++) {
    const kind = TREE_KINDS[t.kind[i]!]!;
    if (kind === 'cypress' || kind === 'pine' || kind === 'palm' || kind === 'olive') continue;
    const x = tile.x + t.xz[i * 2]!, z = tile.z + t.xz[i * 2 + 1]!;
    lists.tree.push(x, ground(x, z) + t.height[i]! * 0.65, z);
  }
  return Object.fromEntries(PLACE_KINDS.map((k) => [k, new Float32Array(lists[k])])) as Points;
}

function outlineArea(p: TileData['ponds'], i: number): number {
  const ring = p.polyStart[i]!, a = p.ringStart[ring]!, b = p.ringStart[ring + 1]!;
  let sum = 0;
  for (let j = a, k = b - 1; j < b; k = j++) sum += p.xz[k * 2]! * p.xz[j * 2 + 1]! - p.xz[j * 2]! * p.xz[k * 2 + 1]!;
  return Math.abs(sum) / 2;
}

/** Keeps the places of all near tiles and finds the closest ones. */
export class Places implements TileLayer {
  readonly id = 'vfx-places';
  readonly levels = ['near'] as const;
  readonly order = 70;
  readonly #tiles = new Map<TileKey, Points>();
  readonly #world: WorldService;

  constructor(world: WorldService) {
    this.#world = world;
  }

  build(view: Parameters<TileLayer['build']>[0]): void {
    this.#tiles.set(view.key, placesOf(view.data, (x, z) => this.#world.groundHeight(x, z)));
    view.onDispose(() => this.#tiles.delete(view.key));
  }

  /** Writes up to `out.length / 3` nearest places as x y z, nearest first, and returns how many. */
  nearest(kind: PlaceKind, x: number, z: number, radius: number, out: Float32Array): number {
    const limit = out.length / 3;
    let found = 0;
    for (const points of this.#tiles.values()) {
      const p = points[kind];
      for (let i = 0; i < p.length; i += 3) {
        const d = (p[i]! - x) ** 2 + (p[i + 2]! - z) ** 2;
        if (d > radius * radius) continue;
        let at = Math.min(found, limit);
        while (at > 0 && (out[at * 3 - 3]! - x) ** 2 + (out[at * 3 - 1]! - z) ** 2 > d) at--;
        if (at >= limit) continue;
        out.copyWithin(at * 3 + 3, at * 3, limit * 3 - 3);
        out[at * 3] = p[i]!;
        out[at * 3 + 1] = p[i + 1]!;
        out[at * 3 + 2] = p[i + 2]!;
        found = Math.min(found + 1, limit);
      }
    }
    return found;
  }
}
