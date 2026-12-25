import { beforeAll, describe, expect, it } from 'vitest';
import type { DistrictManifest, GameContext, JobService, TileData, TileKey, TileLevel, WorldPack } from '@contracts';
import { Kernel, tileKey } from '@core';
import { GROUND, groundIndex, HEIGHT_ROW, patchHeight, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { averageHeight } from './averages.ts';
import { ringOf, sweptDistance, tileDistance, type Focus } from './rings.ts';
import { BRIDGE, height } from './synthetic/city.ts';
import { localJobs } from './synthetic/local-jobs.ts';
import { SyntheticFiles } from './synthetic/synthetic-files.ts';
import { WorldMap } from './world-map.ts';

const PACK = pack as unknown as WorldPack;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const at = (x: number, z: number, more: Partial<Focus> = {}): Focus => ({ x, z, altitude: 2, vx: 0, vz: 0, ...more });

describe('rings', () => {
  const rings = { near: 450, mid: 2200 }, out = { distance: 0 };

  it('measures the way from a moving point to a tile', () => {
    expect(tileDistance(0, 0, 100, 100)).toBe(0);
    expect(tileDistance(1, 0, 100, 100)).toBe(412);
    expect(sweptDistance(2, 0, 100, 100, 1500, 100)).toBe(0);
    expect(sweptDistance(0, 1, -300, 400, 900, 400)).toBeCloseTo(112, 5);
    for (let k = 0; k < 200; k++) {
      const [ax, az, bx, bz] = [0, 1, 2, 3].map((q) => ((k * 7919 + q * 4973) % 4000) - 2000);
      let brute = Infinity;
      for (let s = 0; s <= 2000; s++) brute = Math.min(brute, tileDistance(0, 0, ax + ((bx - ax) * s) / 2000, az + ((bz - az) * s) / 2000));
      expect(sweptDistance(0, 0, ax, az, bx, bz)).toBeLessThanOrEqual(brute + 1e-6);
      expect(sweptDistance(0, 0, ax, az, bx, bz)).toBeGreaterThan(brute - 2);
    }
  });

  it('holds a tile while the focus steps to and fro across a border', () => {
    let level: TileLevel = 'far', changes = 0;
    for (let k = 0; k < 40; k++) {
      const next = ringOf(1, 0, at(512 - 450 + (k % 2 ? 5 : -5), 100), rings, level, out);
      if (next !== level) changes++;
      level = next;
    }
    expect(changes).toBeLessThanOrEqual(2);
    expect(level).toBe('near');
  });

  it('looks ahead of a car and ignores details from a plane', () => {
    expect(ringOf(2, 0, at(400, 100), rings, 'far', out)).toBe('mid');
    expect(ringOf(2, 0, at(400, 100, { vx: 55 }), rings, 'far', out)).toBe('near');
    expect(ringOf(0, 0, at(100, 100, { altitude: 1000 }), rings, 'far', out)).toBe('mid');
    expect(ringOf(0, 0, at(100, 100, { altitude: 4000 }), rings, 'far', out)).toBe('far');
    expect(ringOf(5, 0, at(0, 100, { altitude: 300, vx: 250 }), rings, 'far', out)).toBe('mid');
  });
});

/** A square of 120 m that straddles four tiles and one small circle, both in the houses around the origin of the grid. */
function district(world: { toLatLon(x: number, z: number): readonly [number, number] }, osm: number): DistrictManifest {
  const p = (x: number, z: number): [number, number] => [...world.toLatLon(x, z)] as [number, number];
  return {
    id: 'test', name: { tr: 'Deneme', en: 'Test' }, municipality: 'Beyoğlu', side: 'europe', neighbourhoods: ['Beyoğlu/Cihangir Mahallesi'], center: p(0, 0), about: { tr: '', en: '' },
    style: { facades: {}, palette: [], roofs: {}, floors: { min: 1, max: 2, typical: 1 }, shopfronts: 0, streets: 'mixed', wear: 0, greenery: 0 },
    life: { pedestrians: 1, traffic: 1, parkedCars: 1, people: {}, vehicles: {}, animals: {} },
    landmarks: [{ id: 'tower', name: { tr: 'Kule', en: 'Tower' }, kind: 'tower', file: 'x', at: p(700, -1700), headingDeg: 0, height: 10, radius: 20, clear: { circle: { at: p(700, -1700), radius: 60 }, what: ['buildings', 'trees'] } }],
    terrain: [{ shape: { polygon: [p(452, -1596), p(572, -1596), p(572, -1476), p(452, -1476)] }, y: 'average', blend: 12 }],
    buildings: { [`w${osm}`]: { floors: 9 } },
  };
}

describe('world map on the invented city', () => {
  let map: WorldMap, events: Array<[TileKey, TileLevel]>, ctx: GameContext, some: number;
  const focus = { x: 500, y: 60, z: -1530 };

  beforeAll(async () => {
    ctx = new Kernel([]).context;
    const jobs = localJobs(), files = new SyntheticFiles(PACK, jobs);
    ctx.services.provide('jobs', jobs);
    const far = await jobs.run('world/far', await files.far());
    some = far.buildings.osm[far.buildings.start[far.buildings.tiles.indexOf('1_-4')] + 3];
    const frame = { toLatLon: (x: number, z: number) => [PACK.origin[0] - z / PACK.metresPerDegree.lat, PACK.origin[1] + x / PACK.metresPerDegree.lon] as const };
    events = [];
    ctx.events.on('world:tile', ({ key, level }) => events.push([key, level]));
    map = new WorldMap({ ctx, pack: PACK, files, index: await files.index(), far, manifests: [district(frame, some)], rings: { near: 200, mid: 700 }, focus: () => focus });
  }, 60000);

  it('waits for required layers and builds in order', async () => {
    const built: string[] = [];
    let release = (): void => {};
    const gate = new Promise<void>((r) => (release = r));
    map.addLayer({ id: 'slow', levels: ['near'], order: 20, required: true, build: () => gate.then(() => void built.push('slow')) });
    map.addLayer({ id: 'first', levels: ['near', 'mid'], order: 0, required: true, build: () => void built.push('first') });
    map.update(0.1);
    let done = false;
    const ready = map.prepare(focus.x, focus.z, 100).then(() => (done = true));
    for (let k = 0; k < 100 && !built.length; k++) await wait(20);
    await wait(100);
    expect(done).toBe(false);
    expect(map.isReady(focus.x, focus.z, 100)).toBe(false);
    release();
    await ready;
    expect(built[0]).toBe('first');
    expect(built).toContain('slow');
    expect(map.isReady(focus.x, focus.z, 100)).toBe(true);
    expect(map.tileLevel('0_-3')).toBe('near');
  });

  it('answers like a brute-force search', () => {
    const tiles = ['0_-3', '0_-4', '1_-3', '1_-4'].map((k) => map.tile(k as TileKey)!);
    let inside = 0;
    for (let k = 0; k < 6000; k++) {
      const x = 10 + ((k * 137.31) % 1000), z = -2040 + ((k * 91.73) % 1015);
      const t = tiles.find((q) => x >= q.x && x < q.x + TILE_SIZE && z >= q.z && z < q.z + TILE_SIZE)!;
      expect(map.groundHeight(x, z)).toBe(sampleHeight(t.heights, x - t.x, z - t.z));
      expect(map.groundAt(x, z)).toBe(GROUND[t.ground[Math.floor(z - t.z) * TILE_SIZE + Math.floor(x - t.x)]]);
      const hit = tiles.some((q) => inAnyHouse(q, x - q.x, z - q.z));
      expect(map.isInsideBuilding(x, z)).toBe(hit);
      if (hit) inside++;
    }
    expect(inside).toBeGreaterThan(300);
    const pois = tiles.flatMap((t) => t.pois), near = map.poisNear(520, -1550, 180, ['shop']);
    expect(near.length).toBeGreaterThan(0);
    expect(new Set(near.map((p) => p.id))).toEqual(new Set(pois.filter((p) => p.type.startsWith('shop.') && Math.hypot(p.x - 520, p.z + 1550) <= 180).map((p) => p.id)));
  });

  it('applies patches the same on both sides of tile borders and clears a landmark', () => {
    const [a, b, c, d] = (['0_-3', '0_-4', '1_-3', '1_-4'] as const).map((k) => map.tile(k)!);
    // Nodes on the shared borders are stored twice and must agree, the extra rows included.
    for (let j = 0; j < HEIGHT_ROW; j++) for (const [w, e] of [[a, c], [b, d]]) for (const i of [-1, 0, 1]) expect(w.heights[j * HEIGHT_ROW + 129 + i]).toBeCloseTo(e.heights[j * HEIGHT_ROW + 1 + i], 3);
    const flat = map.groundHeight(512, -1536);
    for (const [x, z] of [[470, -1580], [560, -1490], [511.5, -1540], [530, -1500]]) expect(map.groundHeight(x, z)).toBeCloseTo(flat, 3);
    let sum = 0, n = 0;
    for (let z = -1596; z <= -1476; z += 4) for (let x = 452; x <= 572; x += 4) {
      sum += height(x, z);
      n++;
    }
    expect(flat).toBeCloseTo(sum / n, 0);
    expect(map.isInsideBuilding(700, -1700)).toBe(false);
    expect(d.trees.count).toBeGreaterThan(0);
    for (let k = 0; k < 50; k++) expect(map.isInsideBuilding(700 + 40 * Math.sin(k), -1700 + 40 * Math.cos(k))).toBe(false);
    expect(map.streamer.tile('1_-4')!.source.overrides).toEqual({ [`w${some}`]: { floors: 9 } });
    expect(map.streamer.tile('0_-3')!.source.overrides).toEqual({});
    expect(Object.values(map.streamer.tile('1_-4')!.source.districts).map((q) => q.id)).toEqual(['test']);
  });

  it('knows sea, districts and coordinates', () => {
    expect(map.isWater(2691, -1777)).toBe(true);
    expect(map.waterDepth(2691, -1777)).toBeGreaterThan(5);
    expect(map.isWater(500, -1530)).toBe(false);
    expect(map.waterDepth(500, -1530)).toBe(0);
    expect(map.districtAt(700, -1000)?.id).toBe('test');
    expect(map.districtAt(2691, -1777)).toBeNull();
    expect(map.toLocal(map.toLatLon(1234, -567))).toEqual({ x: expect.closeTo(1234, 3), z: expect.closeTo(-567, 3) });
    expect(map.groundAt(1e6, 1e6)).toBeDefined();
    const n = map.groundNormal(500, -1700);
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 6);
  });

  it('knows the ground a hair before the border of a tile', () => {
    for (let k = -6; k <= 6; k++) for (const e of [1e-13, 5e-14, 1e-12, 0]) {
      expect(map.surfaceType(focus.x, k * TILE_SIZE - e)).toBeTypeOf('string');
      expect(map.surfaceType(k * TILE_SIZE - e, focus.z)).toBeTypeOf('string');
    }
  });

  it('answers fast', () => {
    let sum = 0;
    const t = performance.now(), n = 200000;
    for (let k = 0; k < n; k++) {
      const x = (k * 137.31) % 1000, z = -2040 + ((k * 91.73) % 1020);
      sum += map.surfaceHeight(x, z) + (map.isInsideBuilding(x, z) ? 1 : 0) + (map.isWater(x, z) ? 1 : 0);
    }
    const micro = ((performance.now() - t) * 1000) / n;
    console.log(`surfaceHeight + isInsideBuilding + isWater: ${micro.toFixed(2)} microseconds`);
    expect(sum).not.toBeNaN();
    expect(micro).toBeLessThan(8);
  });

  it('stands on the bridge and under it', async () => {
    focus.x = 5000;
    focus.z = BRIDGE.z;
    map.update(0.1);
    await map.prepare(5000, BRIDGE.z, 50);
    expect(map.surfaceHeight(5000, BRIDGE.z)).toBeCloseTo(BRIDGE.y, 0);
    expect(map.surfaceHeight(5000, BRIDGE.z, 20)).toBe(map.groundHeight(5000, BRIDGE.z));
    expect(map.surfaceHeight(5000, BRIDGE.z + 40)).toBeLessThan(0);
    const p = map.surfaceHeight(5119.99, BRIDGE.z), q = map.surfaceHeight(5120.01, BRIDGE.z);
    expect(p).toBeCloseTo(q, 1);
  });

  it('never lets a fast traveller outrun the map, and unloads behind', async () => {
    events.length = 0;
    // 55 m/s for 40 s over land, 10 ticks per second.
    for (let k = 0; k < 400; k++) {
      focus.x = -6000 + k * 5.5;
      focus.z = -6000;
      map.update(0.1);
      await wait(4);
      if (k === 20) await map.prepare(focus.x, focus.z, 100);
      if (k > 60 && k % 20 === 0) expect(map.isReady(focus.x, focus.z, 60)).toBe(true);
    }
    const levels = new Map<TileKey, TileLevel>();
    for (const [k, l] of events) levels.set(k, l);
    expect([...levels.values()].filter((l) => l !== 'far').length).toBeLessThan(40);
    expect(map.tile(tileKey(-14, -12))).toBeUndefined();
    expect([...levels.values()].filter((l) => l === 'far').length).toBeGreaterThan(5);
  }, 40000);
});

function inAnyHouse(t: TileData, x: number, z: number): boolean {
  const b = t.buildings;
  for (let p = 0; p < b.count; p++) {
    let inside = false;
    for (let v = b.ringStart[p], u = b.ringStart[p + 1] - 1; v < b.ringStart[p + 1]; u = v++) {
      const [xv, zv, xu, zu] = [b.xz[v * 2], b.xz[v * 2 + 1], b.xz[u * 2], b.xz[u * 2 + 1]];
      if (zv > z !== zu > z && x < ((xu - xv) * (z - zv)) / (zu - zv) + xv) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

it('frees what a fast traveller leaves behind although no frame ever has time to spare', async () => {
  const ctx = new Kernel([]).context, inner = localJobs(), files = new SyntheticFiles(PACK, inner), here = { x: -6000, y: 600, z: -6000 };
  // A main thread that always has something to build: tasks of low priority never get their turn.
  const jobs: JobService = { ...inner, main: (task, o) => ((o?.priority ?? 0) < 0 ? new Promise(() => {}) : inner.main(task, o)) };
  ctx.services.provide('jobs', jobs);
  const far = await inner.run('world/far', await files.far());
  let alive = 0, most = 0, left = 0;
  const map = new WorldMap({ ctx, pack: PACK, files, index: await files.index(), far, manifests: [], rings: { near: 200, mid: 700 }, focus: () => here });
  map.addLayer({ id: 'things', levels: ['near', 'mid'], order: 0, required: true, build: (view) => {
    most = Math.max(most, ++alive);
    view.onDispose(() => {
      alive--;
      left++;
    });
  } });
  for (let k = 0; k < 300; k++) {
    here.x += 24;
    map.update(0.1);
    await wait(4);
  }
  expect(left).toBeGreaterThan(20);
  expect(most).toBeLessThan(60);
  map.dispose();
}, 40000);

describe('averages', () => {
  it('takes the centre when a shape is smaller than the grid', () => {
    const heights = new Float32Array(HEIGHT_ROW ** 2).map((_, k) => (k % HEIGHT_ROW) - 1);
    const tile = { x: 0, z: 0, heights };
    expect(averageHeight({ circle: [10, 10, 0.5] }, [tile])).toBeCloseTo(2.5, 5);
    expect(averageHeight({ polygon: [[0, 0], [0, 40], [40, 40], [40, 0]] }, [tile])).toBeCloseTo(4.5, 0);
    expect(patchHeight([{ circle: [10, 10, 5], y: 3, blend: 0 }], 10, 10, 9)).toBe(3);
    expect(groundIndex('sea')).toBeGreaterThan(0);
  });
});
