import { Vector3, type InstancedBufferGeometry, type Mesh } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { TileData, TileKey } from '@contracts';
import type { CityStreets } from '@contracts/ext/street-props.ts';
import { globals } from '@kit/render/index.ts';
import { CityLights, share } from './live/city-lights.ts';
import { groundIndex, HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { city, hasMap, index, misplaced, planReal } from './plan/real-tiles.ts';
import { quarterOf, RULES, STALLS, PLACES, CAFES } from './plan/rules.ts';
import { Site } from './plan/site.ts';
import { buildShape, footOf } from './shapes/build.ts';
import { linesOf, plate, slotOf } from './shapes/kinds.ts';

describe('kinds', () => {
  it('every kind in the rules exists', () => {
    const kinds = [...RULES.flatMap((r) => r.kinds), ...STALLS, ...Object.values(PLACES).flatMap((p) => p.kinds), ...Object.values(CAFES).flat()].filter((k) => k !== '@bench');
    for (const k of kinds) expect(footOf(k), k).not.toBeNull();
  });

  it('a name plate waits for its text', () => {
    const shape = buildShape(plate('ISTIKLAL CADDESI', false))!;
    expect(shape.signs.map((s) => slotOf(s.text)).sort()).toEqual([0, 1]);
    expect(shape.lods).toHaveLength(3);
    expect(linesOf(-7)).toBeTypeOf('string');
  });

  it('a lamp needs only the ground under its post', () => {
    const foot = footOf('lamp-road')!;
    expect(foot.z1 - foot.z0).toBeLessThan(0.6);
    expect(foot.height).toBeGreaterThan(10);
  });
});

it('quarters without a district file follow the municipality', () => {
  expect(quarterOf(undefined, 'Fatih')).toBe('ottoman');
  expect(quarterOf(undefined, undefined)).toBe('dense');
});

it('a cycle lane of a campus stays free, a path elsewhere does not', () => {
  const none = { count: 0, start: new Uint32Array(1), polyStart: new Uint32Array(1), ringStart: new Uint32Array(1), xz: new Float32Array(), kind: new Uint8Array(), flags: new Uint8Array(), y: new Float32Array(), height: new Float32Array() };
  const tile = {
    x: 0, z: 0, heights: new Float32Array(HEIGHT_ROW ** 2), ground: new Uint8Array(TILE_SIZE ** 2).fill(groundIndex('grass')), decks: [], rails: none, barriers: none, trees: none, ponds: none, buildings: none,
    surfaces: { count: 1, polyStart: Uint32Array.of(0, 1), ringStart: Uint32Array.of(0, 4), xz: Float32Array.of(50, 50, 50, 56, 90, 56, 90, 50), ground: Uint8Array.of(groundIndex('path')) },
  } as unknown as TileData;
  const campus = { polygon: [[0, 0], [0, 200], [200, 200], [200, 0]] as const, change: [], pavers: true, kerbs: true }, bin = footOf('bin-litter')!;
  expect(new Site(tile).fits(bin, 70, 53, 0)).toBe(true);
  expect(new Site({ ...tile, paving: [campus] }).fits(bin, 70, 53, 0)).toBe(false);
});

describe('city lights', () => {
  it('distant lamps thin out', () => {
    expect(share(200)).toBe(1);
    expect(share(5000)).toBeLessThan(0.25);
  });

  it('only lamps close by get a pool of light, and nothing is on by day', () => {
    // 100 lamps in the tile of the eye, 100 more 5 km to the east.
    const lamps = new Float32Array(200 * 4), lights = new CityLights({ tiles: ['10_0', '0_0'], lampStart: Uint32Array.of(0, 100, 200), lamps } as unknown as CityStreets, undefined);
    lamps.fill(1, 400);
    lights.update(new Vector3(256, 2, 256));
    expect(lights.root.visible).toBe(false);
    globals.night.value = 1;
    lights.update(new Vector3(256, 2, 256));
    const [pools, points] = lights.root.children.map((m) => (m as Mesh<InstancedBufferGeometry>).geometry);
    expect(pools!.instanceCount).toBe(100);
    expect(points!.instanceCount).toBe(100 + Math.ceil(100 * share(5120)));
    expect(points!.getAttribute('lamp').getX(0)).toBe(1);
    globals.night.value = 0;
    lights.dispose();
  });
});

describe.skipIf(!hasMap)('50 tiles of the real map', () => {
  it('nothing stands on a carriageway or in a house, and a plan repeats itself', { timeout: 240_000 }, async () => {
    const world = index(), streets = await city(), keys = (Object.keys(world.tiles) as TileKey[]).filter((k) => world.tiles[k]!.buildings > 150);
    let count = 0;
    const wrong: ReturnType<typeof misplaced> = [];
    for (let i = 0; i < 50; i++) {
      const { tile, props } = await planReal(keys[Math.floor(((i + 0.5) * keys.length) / 50)]!, world, streets);
      count += props.count;
      wrong.push(...misplaced(tile, props));
      if (i === 25) expect((await planReal(tile.key, world, streets)).props.place).toEqual(props.place);
    }
    expect(count).toBeGreaterThan(20_000);
    expect(wrong).toEqual([]);
  });
});
