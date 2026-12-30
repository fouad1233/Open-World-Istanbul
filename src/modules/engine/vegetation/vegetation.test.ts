import { describe, expect, it } from 'vitest';
import type { TileData, TileSource } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import { firstShape, PLANTS, SHAPES } from '@kit/plants/index.ts';
import { distanceTo, GROUND, groundIndex, HEIGHT_ROW, pavedCells, slivers, TILE_SIZE } from '@kit/world/index.ts';
import { farWoods } from './far-woods.ts';
import { GroundWindow, WINDOW } from './ground-window.ts';
import { BLOCK, pack, scaleOf, shapeOf, toBlocks, turnOf, YAW_STEPS, type Plant } from './instance.ts';
import { PlantPool } from './plant-pool.ts';
import { BASE_RANK, FEWER, fullWood, grassShare, grown, LATEST, left, ownFactor, PICTURE, reach, SHADOW } from './reach.ts';
import { plantTile as plant } from './scatter.ts';
import { quads, QUADS, turns } from './shapes.ts';

/** A tile of one class with a road across and a house in the middle. */
function tile(ground: string, extra: Partial<TileData> = {}): TileData {
  const cells = new Uint8Array(TILE_SIZE ** 2).fill(groundIndex(ground as never));
  for (let x = 0; x < TILE_SIZE; x++) for (let z = 100; z < 108; z++) cells[z * TILE_SIZE + x] = groundIndex('road');
  for (let x = 240; x < 260; x++) for (let z = 240; z < 260; z++) cells[z * TILE_SIZE + x] = groundIndex('building');
  return { key: '1_0', tx: 1, tz: 0, x: 512, z: 0, ground: cells, heights: new Float32Array(HEIGHT_ROW ** 2).fill(20), decks: [], surfaces: { count: 0 }, trees: { count: 0, xz: new Float32Array(), kind: new Uint8Array(), height: new Float32Array() }, ...extra } as unknown as TileData;
}
const plantTile = (t: TileData, source: Pick<TileSource, 'clears'>, density: number): Plant[] => plant(t, source, density, pavedCells(t));
const species = (p: Plant): string => PLANTS[SHAPES[p.shape]!.plant]!.id;

describe('planting', () => {
  const none = { clears: [] };
  it('keeps off roads and houses, and closes a wood', () => {
    const t = tile('forest'), all = plantTile(t, none, 1), trees = all.filter((p) => species(p) !== 'shrub');
    expect(trees.length).toBeGreaterThan(4500);
    expect(trees.length).toBeLessThan(8000);
    for (const p of all) expect(GROUND[t.ground[Math.floor(p.z) * TILE_SIZE + Math.floor(p.x - 512)]!]!.id).toBe('forest');
    for (const p of all) expect(p.y).toBe(20);
  });

  it('gives every place its character', () => {
    const count = (ground: string, id: string): number => plantTile(tile(ground), none, 1).filter((p) => species(p) === id).length;
    expect(count('cemetery', 'cypress')).toBeGreaterThan(count('cemetery', 'street-tree') * 3);
    expect(count('scrub', 'shrub')).toBeGreaterThan(count('park', 'shrub'));
    expect(count('plaza', 'plane')).toBe(0);
    expect(plantTile(tile('park'), none, 0.3).length).toBeLessThan(plantTile(tile('park'), none, 1).length * 0.45);
  });

  it('is the same every time and obeys clear zones', () => {
    expect(plantTile(tile('park'), none, 1)).toEqual(plantTile(tile('park'), none, 1));
    const bare = plantTile(tile('forest'), { clears: [{ circle: [700, 300, 60], what: ['buildings'] }] }, 1);
    expect(bare.some((p) => Math.hypot(p.x - 700, p.z - 300) < 60)).toBe(false);
  });

  it('plants mapped trees where they stand, with their kind and height', () => {
    const trees = { count: 2, xz: Float32Array.from([50, 60, 80, 90]), kind: Uint8Array.from([2, 1]), height: Float32Array.from([12, 0]) };
    const out = plantTile(tile('plaza', { trees }), none, 1);
    expect(out.map((p) => [p.x, p.z, species(p)])).toEqual([[562, 60, 'cypress'], [592, 90, 'plane']]);
    expect(SHAPES[out[0]!.shape]!.height * out[0]!.scale).toBeCloseTo(12, 0);
  });

  it('lets no crown grow into a bridge', () => {
    // A deck 12 m wide along z; its top lies `up` metres over the ground.
    const deck = (up: number): TileData['decks'][number] => ({ kind: 'bridge', osm: 1, ground: groundIndex('road'), thickness: 1.2, positions: Float32Array.of(200, 20 + up, 0, 212, 20 + up, 0, 212, 20 + up, 512, 200, 20 + up, 512), indices: Uint32Array.of(0, 1, 2, 0, 2, 3), parapets: new Uint32Array(), piers: new Float32Array() });
    const planted = { count: 3, xz: Float32Array.of(206, 300, 217.5, 200, 330, 60), kind: new Uint8Array(3).fill(1), height: Float32Array.of(9, 11, 11) } as unknown as TileData['trees'];
    const at = (plants: Plant[], x: number, z: number): Plant | undefined => plants.find((p) => Math.abs(p.x - 512 - x) < 0.01 && Math.abs(p.z - z) < 0.01);
    const low = plantTile(tile('sidewalk', { trees: planted, decks: [deck(6)] }), { clears: [] }, 1), high = plantTile(tile('sidewalk', { trees: planted, decks: [deck(26)] }), { clears: [] }, 1);
    expect([!!at(low, 206, 300), !!at(low, 217.5, 200), !!at(low, 330, 60)]).toEqual([false, true, true]);
    const beside = at(low, 217.5, 200)!;
    expect(SHAPES[beside.shape]!.radius * beside.scale).toBeLessThan(5.5);
    // Below a high viaduct stands the same tree as under the open sky.
    expect(at(high, 206, 300)!.scale).toBe(at(plantTile(tile('sidewalk', { trees: planted }), { clears: [] }, 1), 206, 300)!.scale);
    for (const p of plantTile(tile('park', { decks: [deck(6)] }), { clears: [] }, 1)) if (!['shrub', 'tulips'].includes(species(p))) expect(Math.abs(p.x - 512 - 206) - SHAPES[p.shape]!.radius * p.scale).toBeGreaterThan(6);
  });

  it('finds the strips between two carriageways, not the lawn beside them', () => {
    const t = tile('grass'), road = groundIndex('road');
    for (let x = 0; x < TILE_SIZE; x++) for (let z = 110; z < 116; z++) t.ground[z * TILE_SIZE + x] = road;
    const found = [...slivers(t)].map((c) => Math.floor(c / TILE_SIZE));
    expect(found.length).toBeGreaterThan(1000);
    expect(found.every((z) => z === 108 || z === 109)).toBe(true);
    expect(plantTile(t, none, 1).some((p) => p.z > 100 && p.z < 116)).toBe(false);
  });

  it('measures distances', () => {
    const d = distanceTo((c) => c === 100 * TILE_SIZE + 100);
    expect(d[100 * TILE_SIZE + 110]).toBe(10);
    expect(d[103 * TILE_SIZE + 104]).toBeCloseTo(5.24, 1);
  });
});

describe('packing', () => {
  it('survives 32 bit floats', () => {
    const last = SHAPES.length - 1, code = pack({ shape: last, yaw: 6.2, scale: 1.234, rank: 0.99 });
    expect(Math.fround(code)).toBe(code);
    expect(shapeOf(code)).toBe(last);
    expect(scaleOf(code)).toBeCloseTo(1.23, 5);
  });

  it('makes blocks that hold every plant inside their ball', () => {
    const plants: Plant[] = Array.from({ length: 300 }, (_, i) => ({ x: (i * 37) % 512, y: 5, z: (i * 91) % 512, shape: firstShape('plane'), yaw: 0, scale: 1, rank: (i % 100) / 100 }));
    const b = toBlocks(plants, [0.5, 1.01], () => 25, 0, 0);
    expect(b.count).toBe(300);
    expect(b.data.length).toBe((b.bounds.length / 5) * BLOCK * 4);
    let seen = 0;
    for (let i = 0; i < b.data.length / 4; i++) {
      if (b.data[i * 4 + 3]! < 0) continue;
      seen++;
      const [cx, , cz, r] = b.bounds.subarray(Math.floor(i / BLOCK) * 5);
      expect(Math.hypot(b.data[i * 4]! - cx!, b.data[i * 4 + 2]! - cz!)).toBeLessThanOrEqual(r! + 1e-3);
    }
    expect(seen).toBe(300);
  });

  it('gives blocks back', () => {
    const pool = new PlantPool(1), blocks = toBlocks([{ x: 1, y: 2, z: 3, shape: 0, yaw: 0, scale: 1, rank: 0 }], [1.01], () => 10, 0, 0);
    const a = pool.add(blocks), b = pool.add(blocks);
    expect([a, b]).toEqual([[0], [1]]);
    pool.remove(a, 1);
    expect(pool.add(blocks)).toEqual([0]);
    expect(pool.plants).toBe(2);
  });

  it('turns triangles into quads and fits every plant into its places', () => {
    expect(quads([0, 1, 2, 0, 2, 3, 4, 5, 6])).toEqual([0, 1, 2, 3, 4, 5, 6, 6]);
    for (const s of SHAPES) for (const lod of [0, 1] as const) {
      const m = buildModel((b) => PLANTS[s.plant]!.draw(b, { variant: s.variant }), { lod });
      const n = Object.values(m.nodes[0]!.meshes).reduce((a, g) => a + quads(g.indices).length / 4, 0);
      expect(n, `${PLANTS[s.plant]!.id} ${s.variant}, LOD ${lod}`).toBeLessThanOrEqual(QUADS[lod]);
    }
  });
});

describe('changes of level', () => {
  it('never open a hole: a twig shrinks only when the card that stands for it has grown', () => {
    for (let turn = 0; turn <= 1; turn += 0.05) {
      expect([grown(0, turn), left(0, turn), grown(1, turn), left(1, turn)]).toEqual([0, 1, 1, 0]);
      for (let way = 0; way <= 1; way += 0.01) expect(Math.max(grown(way, turn), left(way, turn))).toBeGreaterThan(0.97);
    }
  });

  it('go one after the other, also for a plant that changes early or late', () => {
    expect(FEWER[1] * LATEST).toBeLessThan(SHADOW[0] / (2 - LATEST) + 3);
    expect(FEWER[1] * LATEST).toBeLessThan(PICTURE[0] * (2 - LATEST));
    for (const yaw of [0, 1, 3, 6.2]) {
      const turn = turnOf(pack({ shape: 5, yaw, scale: 1, rank: 0.4 }));
      expect(Math.abs(turn - yaw / (Math.PI * 2))).toBeLessThan(1 / YAW_STEPS);
      expect(Math.abs(ownFactor(turn) - 1)).toBeLessThanOrEqual(LATEST - 1);
    }
  });

  it('let every twig go with the card that takes its place, and leave the wood alone', () => {
    const at = (x: number, wood = false): { at: [number, number, number]; wood: boolean } => ({ at: [x, 5, 0], wood }), coarse = [at(0, true), ...Array.from({ length: 50 }, (_, i) => at(i * 0.2))];
    const [fine, large] = turns([at(3.02), at(0, true), at(9.9)], coarse);
    expect(fine).toEqual([large[16], 65535, large[50]]);
    // Every moment of the change has its cards.
    expect(large.slice(1).sort((a, b) => a - b).every((t, i) => t === Math.floor((i / 50) * 65000))).toBe(true);
  });
});

it('plants that exist only near the player are gone before the near ring ends', () => {
  for (const near of [220, 320, 450, 650]) expect(reach(BASE_RANK, fullWood(near))).toBeLessThanOrEqual(near * 1.02);
});

it('the grass window follows the camera without reading everything again', () => {
  let asked = 0;
  const t = tile('park'), w = new GroundWindow((key) => (asked++, key === '1_0' ? t : undefined)), data = w.texture.image.data as Float32Array;
  w.follow(700, 300);
  const at = (x: number, z: number): number => data[((z % WINDOW) * WINDOW + (x % WINDOW)) * 4 + 1]!;
  expect(at(700, 300)).toBe(1);
  asked = 0;
  w.follow(708, 300);
  expect(asked).toBeLessThan(200);
  expect(at(770, 300)).toBe(1);
  // Paving that came later takes the tufts away.
  const paved = new Uint8Array(TILE_SIZE ** 2).fill(1), known = new Map([['1_0', paved]]), v = new GroundWindow(() => t, (key) => known.get(key));
  v.follow(700, 300);
  known.set('1_0', new Uint8Array(TILE_SIZE ** 2));
  const share = (): number => (v.texture.image.data as Float32Array)[((300 % WINDOW) * WINDOW + (700 % WINDOW)) * 4 + 1]!;
  expect(share()).toBe(0);
  v.refresh('1_0');
  expect(share()).toBe(1);
});

it('far woods stand only on wooded ground, tile by tile', () => {
  const data = new Uint8Array(200 * 200).fill(groundIndex('sea'));
  for (let j = 0; j < 100; j++) data.fill(groundIndex('forest'), j * 200, j * 200 + 100);
  const far = farWoods({ ground: { cell: 8, width: 200, height: 200, x: 0, z: 0, data }, heights: { cell: 32, width: 51, height: 51, x: 0, z: 0, data: new Float32Array(51 * 51).fill(80) }, spacing: 28 });
  expect(far.count).toBeGreaterThan(750);
  expect(far.count).toBeLessThan(900);
  for (let i = 0; i < far.data.length; i += 4) if (far.data[i + 3]! >= 0) expect(far.data[i]).toBeLessThan(800);
  expect(far.tiles.length).toBe((far.bounds.length / 5) * 2);
});

describe('grass', () => {
  it('thins out with distance and ends at its radius', () => {
    const shares = [0, 5, 10, 20, 30, 42].map((d) => grassShare(d, 42));
    expect(shares[0]).toBe(1);
    expect(shares.at(-1)).toBe(0);
    for (let i = 1; i < shares.length; i++) expect(shares[i]!).toBeLessThan(shares[i - 1]!);
  });
});
