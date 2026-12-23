import type { ColliderShape, JobMap, ModelSign, TileData } from '@contracts';
import type { FrontLamp, ShopfrontInput } from '@contracts/ext/shopfronts.ts';
import { hash2 } from '@core/math/rng.ts';
import { buildingSpec, planBuilding, recordOf, type WallRun } from '@kit/facade/index.ts';
import { GROUND, osmKey, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';
import { assignShops, rightOf, type Shop } from '../street/assign.ts';
import { quarterOf } from '../street/mix.ts';
import { hangSigns, type Leds } from './boards.ts';
import { putGoods } from './goods.ts';
import { layoutOf } from './layout.ts';
import { FrontMesh } from './mesh.ts';

/** Signs and goods come in squares of this size around the player. */
export const CELL = 128, CELLS = TILE_SIZE / CELL;
const LAMPS = 9, GOODS_TRIANGLES = 12_000;
/** How crowded the walls are with extra signs. */
const LIVELY: Readonly<Record<string, number>> = { bazaar: 0.8, night: 1, tourist: 0.6, market: 0.7, chic: 0.15, workshop: 0.2, everyday: 0.35 };

/** Share of the shops that hang a sign across a narrow lane. */
const LANES: Readonly<Record<string, number>> = { night: 0.2, market: 0.12, bazaar: 0.08, tourist: 0.05 };

/** Metres to the house across, Infinity where none stands within 9 m. */
function laneAcross(tile: TileData, at: (u: number, d: number) => readonly [number, number]): number {
  for (let d = 1.5; d < 9; d += 0.5) {
    const [x, z] = at(0, d);
    if (x < 0 || z < 0 || x >= TILE_SIZE || z >= TILE_SIZE) return Infinity;
    if (GROUND[tile.ground[Math.floor(z) * TILE_SIZE + Math.floor(x)]!]!.id === 'building') return d + 0.4;
  }
  return Infinity;
}

const recent = new Map<string, Shop[]>();

/** The cells of one tile ask one after the other: remember the last few answers. */
export function shopsOf(tile: TileData, input: ShopfrontInput): Shop[] {
  const key = `${tile.key}|${input.mapped.length}|${input.cards.length}|${input.source.clears.length}`;
  let shops = recent.get(key);
  if (!shops) recent.set(key, (shops = assignShops(tile, input)));
  if (recent.size > 8) recent.delete(recent.keys().next().value!);
  return shops;
}

export const cellOf = (shop: Shop): number => clampCell(shop.slot.x) + clampCell(shop.slot.z) * CELLS;
const clampCell = (v: number): number => Math.min(CELLS - 1, Math.max(0, Math.floor(v / CELL)));

export function buildCell(tile: TileData, input: ShopfrontInput & { cell: number }): JobMap['shopfronts/cell']['out'] {
  const all = shopsOf(tile, input), solid = new FrontMesh(), goods = new FrontMesh(), leds: Leds = { positions: [], uvs: [], indices: [] }, signs: ModelSign[] = [], bodies: ColliderShape[] = [], lamps: Array<FrontLamp & { rank: number }> = [];
  let low = Infinity, high = -Infinity, building = -1, runs: WallRun[] = [];
  all.forEach((shop, i) => {
    if (cellOf(shop) !== input.cell) return;
    const { slot } = shop, l = layoutOf(shop), [tx, tz] = rightOf(slot.yaw), nx = -Math.sin(slot.yaw), nz = -Math.cos(slot.yaw), place = input.places[tile.buildings.neighbourhood[shop.building]!] ?? '';
    low = Math.min(low, slot.y - 1);
    high = Math.max(high, slot.y + 8);
    if (shop.building !== building) {
      building = shop.building;
      const b = tile.buildings, style = input.styles[b.neighbourhood[building]!]!;
      runs = planBuilding(tile, building, buildingSpec(recordOf(b, building), style, input.source.overrides[osmKey(b.osm[building]!)]), style.shopfronts).runs;
    }
    const at = (u: number, d: number): readonly [number, number] => [slot.x + tx * u + nx * d, slot.z + tz * u + nz * d];
    const reach = (u: number, v: number): number => {
      const [x, z] = at(u, 0);
      let out = 0;
      for (const run of runs) {
        if (slot.y + v < run.y0 || slot.y + v > run.y1 || run.nx * nx + run.nz * nz < 0.95) continue;
        const along = (x - run.ax) * run.tx + (z - run.az) * run.tz, d = (run.ax - x) * nx + (run.az - z) * nz;
        if (along >= -0.02 && along <= run.length + 0.02 && d > out && d < 3) out = d;
      }
      return out;
    };
    const ground = (u: number, d: number): number | null => {
      const [x, z] = at(u, d), g = GROUND[tile.ground[Math.min(511, Math.max(0, Math.floor(z))) * TILE_SIZE + Math.min(511, Math.max(0, Math.floor(x)))]!]!;
      const y = sampleHeight(tile.heights, x, z) + (g.raised ?? 0);
      return g.walk < 0.4 || g.drive || g.id === 'building' || Math.abs(y - slot.y) > 0.4 ? null : y;
    };
    let room = 0;
    while (room < 2.6 && ground(0, room + 0.4) !== null) room += 0.4;
    const quarter = quarterOf(place), across = laneAcross(tile, at), spans = across > 3.5 && across < 9.5 && hash2(shop.seed, 50, 71) < (LANES[quarter] ?? 0);
    hangSigns(solid, signs, leds, shop, all[i + 1], reach, room, LIVELY[quarter] ?? 0.35, spans ? across : 0);
    if (goods.triangles < GOODS_TRIANGLES) putGoods(goods, bodies, signs, shop, across, ground);
    if (shop.trade !== 'vacant' && shop.span > 0) {
      const [x, y, z] = solid.point(shop.door * 0.4, l.glass - 0.15, 0.75);
      lamps.push({ x, y, z, color: hash2(shop.seed, 5, 3) < 0.5 ? '#ffdcae' : '#e9f0ff', opens: shop.opens, closes: shop.closes, rank: hash2(shop.seed, 9, 9) });
    }
  });
  const chosen = lamps.sort((a, b) => a.rank - b.rank).slice(0, LAMPS).map(({ rank: _, ...lamp }) => lamp);
  return {
    solid: solid.done(), goods: goods.done(), signs, bodies, lamps: chosen, low, high,
    leds: leds.indices.length ? { positions: Float32Array.from(leds.positions), uvs: Float32Array.from(leds.uvs), indices: Uint32Array.from(leds.indices) } : null,
  };
}
