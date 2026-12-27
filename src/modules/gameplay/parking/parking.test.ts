import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { GroundId, RoadGraphService, TileData, VehicleManifest } from '@contracts';
import '@contracts/ext/roads.ts';
import type { RoadArrays } from '@contracts/ext/roads.ts';
import { openRoads, openTile, sampleHeight, type RoadData } from '@kit/world/index.ts';
import { choose, makePalette } from './palette.ts';
import { baySlots, kerbSlots, rankSlots, type Ground, type Slot } from './slots.ts';
import grounds from '../../../../worlds/ground.json' with { type: 'json' };

const roadModule = import.meta.glob<{ Roads: new (d: RoadArrays, now: () => number) => RoadGraphService }>('/src/modules/engine/roads/index.ts'), builder = import.meta.glob<{ buildGraph(d: RoadData): RoadArrays }>('/src/modules/engine/roads/graph/build.ts');
const catalogue = Object.values(import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' }));
const ROADS = 'public/worlds/istanbul/roads.owc', TX = 8, TZ = 6, TILE = `public/worlds/istanbul/tiles/${TX}_${TZ}.owt`;
const buffer = (file: string): ArrayBuffer => {
  const b = readFileSync(file);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

describe.skipIf(!existsSync(ROADS) || !existsSync(TILE))('parked cars in Kadıköy', () => {
  let roads: RoadGraphService, tile: TileData, ground: Ground;
  const slots: Slot[] = [];

  beforeAll(async () => {
    const [{ Roads }, { buildGraph }] = await Promise.all([Object.values(roadModule)[0](), Object.values(builder)[0]()]);
    roads = new Roads(buildGraph(await openRoads(buffer(ROADS))), () => 0);
    const { poiTypes } = JSON.parse(readFileSync('public/worlds/istanbul/index.json', 'utf8')) as { poiTypes: string[] };
    tile = await openTile({ key: `${TX}_${TZ}`, tx: TX, tz: TZ, bytes: buffer(TILE), poiTypes, patches: [], clears: [], districts: {}, overrides: {} });
    ground = {
      at: (x, z) => {
        const i = Math.floor(x - tile.x), k = Math.floor(z - tile.z);
        return (i < 0 || k < 0 || i > 511 || k > 511 ? 'sea' : grounds[tile.ground[k * 512 + i]].id) as GroundId;
      },
      height: (x, z) => sampleHeight(tile.heights, x - tile.x, z - tile.z) + (grounds[tile.ground[Math.min(511, Math.max(0, Math.floor(z - tile.z))) * 512 + Math.min(511, Math.max(0, Math.floor(x - tile.x)))]].raised ?? 0),
    };
    for (const id of roads.edgesNear(tile.x + 256, tile.z + 256, 370)) if (roads.allows(id, 'car')) kerbSlots(roads, roads.edge(id), ground, 1, [], slots);
  }, 60_000);

  it('finds a few hundred places at the kerb and some in car parks', () => {
    const bays: Slot[] = [];
    baySlots(tile.marks, tile.x, tile.z, ground, 1, bays);
    const pavement = slots.filter((s) => Math.abs(s.roll) > 0.05).length;
    console.log(`${slots.length} at the kerb (${pavement} with two wheels on the pavement), ${bays.length} in bays`);
    expect(slots.length).toBeGreaterThan(120);
    expect(bays.length).toBeGreaterThan(20);
    expect(pavement).toBeGreaterThan(30);
  });

  it('lines up cabs at a rank', () => {
    const cabs: Slot[] = [];
    for (let i = 0; i < slots.length; i += 10) rankSlots(roads, slots[i].x, slots[i].z, ground, cabs);
    expect(cabs.length).toBeGreaterThan(20);
    for (const c of cabs) expect(c.kind).toBe('taxi');
  });

  it('leaves the lanes free', () => {
    for (const s of slots) {
      const hit = roads.nearest(s.x, s.z, { mode: 'car', maxDistance: 20 })!, { edge, lane } = hit;
      if (roads.laneWidth(edge.id) < 2.35) continue;
      const p = roads.sample({ ...lane, lane: 0 }), off = Math.abs((s.x - p.x) * Math.cos(p.yaw) - (s.z - p.z) * Math.sin(p.yaw));
      // A passing car is 1.8 m wide: middle to middle at least its half, the parked half and some air.
      expect(off, `${edge.class} ${edge.id} width ${edge.width}`).toBeGreaterThan(1.95);
    }
  });

  it('puts the same cars into the same places every time', () => {
    const again: Slot[] = [];
    for (const id of roads.edgesNear(tile.x + 256, tile.z + 256, 370)) if (roads.allows(id, 'car')) kerbSlots(roads, roads.edge(id), ground, 1, [], again);
    expect(again).toEqual(slots);
  });

  it('chooses cars that fit, and rare ones only where the rich live', () => {
    const plain = makePalette(catalogue, undefined, 0), rich = makePalette(catalogue, undefined, 1), dear = (p: typeof plain): number => p.filter((c) => c.car.price > 4e6).length;
    expect(plain.at(-1)!.upTo).toBeCloseTo(1);
    for (let i = 0; i < 40; i++) expect(choose(plain, i / 40, 4.75)!.dimensions.length).toBeLessThanOrEqual(4.75);
    expect(dear(rich)).toBeGreaterThanOrEqual(dear(plain));
  });
});
