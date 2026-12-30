import { Vector3, type InstancedBufferGeometry, type Mesh } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { LocalClear, TileData, TileKey } from '@contracts';
import type { CityStreets, StreetPropsInput } from '@contracts/ext/street-props.ts';
import { globals } from '@kit/render/index.ts';
import { CityLights, share } from './live/city-lights.ts';
import { GROUND, groundIndex, HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { Planner } from './plan/planner.ts';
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

describe('clear zones of a landmark', () => {
  /** A square of pavement without houses, roads or anything else, 512 m east of the origin. */
  const planner = (...what: LocalClear['what']): Planner => {
    const none = { count: 0, polyStart: Uint32Array.of(0), ringStart: Uint32Array.of(0), xz: new Float32Array() }, lines = { count: 0, start: Uint32Array.of(0), xz: new Float32Array() };
    const tile = {
      key: '1_0', tx: 1, tz: 0, x: TILE_SIZE, z: 0, heights: new Float32Array(HEIGHT_ROW ** 2), ground: new Uint8Array(TILE_SIZE ** 2).fill(GROUND.findIndex((g) => g.id === 'sidewalk')),
      buildings: none, surfaces: none, ponds: none, rails: lines, barriers: lines, decks: [], trees: { count: 0, xz: new Float32Array() }, pois: [], names: [],
    } as unknown as TileData;
    const clears: LocalClear[] = [{ circle: [TILE_SIZE + 100, 100, 10], what }];
    return new Planner({ source: { clears, districts: {} }, streets: { id: new Uint32Array() }, authored: [], posts: null, municipalities: [], density: 1 } as unknown as StreetPropsInput, tile);
  };

  it('keep street furniture away where the landmark lays the street itself', () => {
    const p = planner('surfaces', 'roads', 'props');
    expect(p.place('bollard-steel', 100, 100, 0)).toBe(false);
    expect(p.post('lamp-road', 100, 95, 0, 1, 0, 4, 0)).toBe(false);
    expect(p.hang('lamp-wall-shade', 100, 100, 0, 1)).toBe(false);
    p.onDeck('lamp-road', 100, 5, 100, 0);
    expect(p.props).toEqual([]);
    expect(p.place('bollard-steel', 100, 112, 0)).toBe(true);
    // What the district file asks for by name stands wherever it says.
    p.force({ prop: 'bench-iron', x: TILE_SIZE + 100, z: 100, y: 0, yaw: 0, scale: 1 });
    expect(p.props.map((q) => q.kind)).toEqual(['bollard-steel', 'bench-iron']);
  });

  it('leave it alone where only the fences of the map have to go', () => {
    expect(planner('trees', 'props').place('bollard-steel', 100, 100, 0)).toBe(true);
    expect(planner('roads').place('bollard-steel', 100, 100, 0)).toBe(true);
  });
});

it('a cycle lane of a campus stays free, one elsewhere does not', () => {
  const none = { count: 0, start: new Uint32Array(1), polyStart: new Uint32Array(1), ringStart: new Uint32Array(1), xz: new Float32Array(), kind: new Uint8Array(), flags: new Uint8Array(), y: new Float32Array(), height: new Float32Array() };
  const tile = {
    x: 0, z: 0, heights: new Float32Array(HEIGHT_ROW ** 2), ground: new Uint8Array(TILE_SIZE ** 2).fill(groundIndex('sidewalk')), decks: [], rails: none, barriers: none, trees: none, ponds: none, buildings: none, surfaces: none,
  } as unknown as TileData;
  const campus = { polygon: [[0, 0], [0, 200], [200, 200], [200, 0]] as const, change: [], pavers: true, kerbs: true }, bin = footOf('bin-litter')!, lane = { length: 40, half: 1.1, at: (s: number) => ({ x: 50 + s, z: 53 }) };
  const free = (site: Site, z: number): boolean => {
    site.keepLaneFree(lane);
    return site.fits(bin, 70, z, 0, { lane: 'none' });
  };
  expect(free(new Site(tile), 53)).toBe(true);
  expect(free(new Site({ ...tile, paving: [campus] }), 53)).toBe(false);
  expect(free(new Site({ ...tile, paving: [campus] }), 56)).toBe(true);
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
