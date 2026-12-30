import { readFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { TileData } from '@contracts';
import { applyEdits, centre, EDGE, gridIndices, GROUND, groundIndex, HEIGHT_ROW, innerHeights, inZone, nodeNormal, patchHeight, sampleHeight, TILE_SIZE } from './index.ts';

const height = (x: number, z: number): number => 20 + 8 * Math.sin(x / 31) * Math.cos(z / 23) + x * 0.04;
const heights = new Float32Array(HEIGHT_ROW * HEIGHT_ROW);
for (let j = 0; j < HEIGHT_ROW; j++) for (let i = 0; i < HEIGHT_ROW; i++) heights[j * HEIGHT_ROW + i] = height((i - 1) * 4, (j - 1) * 4);

/** Two square houses and one tree, tile (2, -1). */
function sample(): TileData {
  const u8 = (...v: number[]): Uint8Array => Uint8Array.from(v), f = (...v: number[]): Float32Array => Float32Array.from(v);
  const none = { count: 0, polyStart: new Uint32Array(1), ringStart: new Uint32Array(1), xz: f() }, noLines = { count: 0, start: new Uint32Array(1), xz: f() };
  return {
    key: '2_-1', tx: 2, tz: -1, x: 1024, z: -512, heights, ground: new Uint8Array(TILE_SIZE ** 2), names: ['Ev'], decks: [], pois: [{ id: 1, type: 'shop.bakery', x: 1124, z: -412, yaw: 0, building: 1 }],
    buildings: {
      count: 2, polyStart: Uint32Array.of(0, 1, 2), ringStart: Uint32Array.of(0, 4, 8),
      xz: f(10, 10, 10, 20, 20, 20, 20, 10, 100, 100, 100, 110, 110, 110, 110, 100),
      osm: Float64Array.of(11, -22), yBase: f(5, 5), yDoor: f(6, 6), height: f(9, 0), levels: u8(3, 0), estimate: f(9, 12), minHeight: f(0, 0), kind: u8(1, 1), roof: u8(0, 0), roofHeight: f(0, 0),
      wallColor: new Uint32Array(2), roofColor: new Uint32Array(2), neighbourhood: new Uint16Array(2), edges: u8(EDGE.door, 0, 0, 0, 0, EDGE.door, 0, 0), name: Int32Array.of(-1, 0),
    },
    surfaces: { ...none, ground: u8() }, marks: { ...noLines, kind: u8(), width: f() }, rails: { ...noLines, y: f(), kind: u8(), flags: u8() },
    trees: { count: 1, xz: f(50, 50), kind: u8(1), height: f(8) }, barriers: { ...noLines, kind: u8(), height: f() }, ponds: { ...none, level: f() },
  };
}

describe('ground table', () => {
  it('has unique ids and known indices', () => {
    expect(new Set(GROUND.map((g) => g.id)).size).toBe(GROUND.length);
    expect(GROUND[groundIndex('sidewalk')].raised).toBeGreaterThan(0.1);
    expect(JSON.parse(readFileSync(new URL('../../../worlds/ground.json', import.meta.url), 'utf8'))).toHaveLength(GROUND.length);
  });
});

describe('terrain', () => {
  beforeAll(() => RAPIER.init());

  it('sampler, triangles and the Rapier heightfield agree', () => {
    const n = 128, inner = innerHeights(heights), columns = new Float32Array(inner.length);
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) columns[c * (n + 1) + r] = inner[r * (n + 1) + c];
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.heightfield(n, n, columns, { x: TILE_SIZE, y: 1, z: TILE_SIZE }).setTranslation(TILE_SIZE / 2, 0, TILE_SIZE / 2));
    world.step();
    const index = gridIndices(n);
    for (let k = 0; k < 400; k++) {
      const x = (k * 37.313) % 511.9 + 0.05, z = (k * 91.77) % 511.9 + 0.05;
      const hit = world.castRay(new RAPIER.Ray({ x, y: 200, z }, { x: 0, y: -1, z: 0 }), 400, true)!;
      const y = sampleHeight(heights, x, z);
      expect(Math.abs(200 - hit.timeOfImpact - y)).toBeLessThan(0.01);
      // The same point on the mesh triangles.
      const cell = Math.floor(z / 4) * n + Math.floor(x / 4);
      const found = [0, 3].some((o) => {
        const [a, b, c] = [0, 1, 2].map((q) => index[cell * 6 + o + q]).map((v) => [(v % (n + 1)) * 4, inner[v], Math.floor(v / (n + 1)) * 4]);
        const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
        const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, w = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
        return u >= -1e-6 && w >= -1e-6 && u + w <= 1 + 1e-6 && Math.abs(u * a[1] + w * b[1] + (1 - u - w) * c[1] - y) < 0.01;
      });
      expect(found).toBe(true);
    }
  });

  it('terrain triangles face up and normals are unit length', () => {
    const [a, b, c] = [...gridIndices(1)].slice(0, 3).map((v) => [v % 2, Math.floor(v / 2)]);
    expect((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])).toBeGreaterThan(0);
    const n = [0, 0, 0];
    nodeNormal(heights, 128, 0, n, 0);
    expect(Math.hypot(...n)).toBeCloseTo(1, 5);
  });
});

describe('edits', () => {
  it('flattens a square and lets the houses follow', () => {
    const patch = { circle: [1024 + 105, -512 + 105, 30] as const, y: 3, blend: 10 };
    expect(patchHeight([patch], 1129, -407, 50)).toBe(3);
    expect(patchHeight([patch], 1129 + 45, -407, 50)).toBe(50);
    const t = applyEdits(sample(), { patches: [patch], clears: [] });
    expect(sampleHeight(t.heights, 105, 105)).toBeCloseTo(3, 5);
    expect(t.buildings.yDoor[1]).toBeCloseTo(3, 5);
    expect(t.buildings.yDoor[0]).toBe(6);
    expect(sampleHeight(sample().heights, 105, 105)).not.toBeCloseTo(3, 1);
  });

  it('removes buildings by id and by area, and keeps the arrays consistent', () => {
    const byId = applyEdits(sample(), { patches: [], clears: [{ osm: ['w11'], what: ['buildings'] }] });
    expect(byId.buildings.count).toBe(1);
    expect([...byId.buildings.osm]).toEqual([-22]);
    expect(centre(byId.buildings, 0)).toEqual([105, 105]);
    expect([...byId.buildings.edges]).toEqual([0, EDGE.door, 0, 0]);
    expect(byId.pois[0].building).toBe(0);
    const byArea = applyEdits(sample(), { patches: [], clears: [{ polygon: [[1100, -420], [1100, -390], [1140, -390], [1140, -420]], what: ['buildings', 'trees'] }] });
    expect([...byArea.buildings.osm]).toEqual([11]);
    expect(byArea.pois[0].building).toBe(-1);
    expect(byArea.trees.count).toBe(1);
  });

  it('cuts fences where a zone clears props', () => {
    const tile = { ...sample(), barriers: { count: 3, start: Uint32Array.of(0, 2, 5, 7), xz: Float32Array.of(0, 50, 100, 50, 0, 80, 40, 80, 40, 200, 48, 48, 52, 52), kind: Uint8Array.of(3, 1, 2), height: Float32Array.of(2, 1, 3) } };
    const { barriers } = applyEdits(tile, { patches: [], clears: [{ circle: [1024 + 50, -512 + 50, 10], what: ['props'] }] });
    // The first is cut in two, the second stays whole, the third lay inside.
    expect(barriers.count).toBe(3);
    expect([...barriers.kind]).toEqual([3, 3, 1]);
    expect([...barriers.height]).toEqual([2, 2, 1]);
    expect([...barriers.xz.subarray(barriers.start[2] * 2)]).toEqual([0, 80, 40, 80, 40, 200]);
    const first = [...barriers.xz.subarray(0, barriers.start[1] * 2)], second = [...barriers.xz.subarray(barriers.start[1] * 2, barriers.start[2] * 2)];
    expect(first.slice(0, 2)).toEqual([0, 50]);
    expect(first[first.length - 2]).toBeCloseTo(40, 0);
    expect(second[0]).toBeCloseTo(61, 0);
    expect(second.slice(-2)).toEqual([100, 50]);
    expect(applyEdits(tile, { patches: [], clears: [{ circle: [1024 + 50, -512 + 50, 10], what: ['buildings'] }] }).barriers.count).toBe(3);
  });

  it('lays other ground inside an outline, in the raster and in the crisp polygons, and plants trees', () => {
    const [yard, grass, plaza, path] = (['yard', 'grass', 'plaza', 'path'] as const).map(groundIndex) as [number, number, number, number], plain = sample();
    const tile = {
      ...plain, ground: new Uint8Array(TILE_SIZE ** 2).fill(yard),
      surfaces: { count: 2, polyStart: Uint32Array.of(0, 1, 2), ringStart: Uint32Array.of(0, 4, 8), xz: Float32Array.of(10, 10, 10, 20, 20, 20, 20, 10, 30, 10, 30, 20, 60, 20, 60, 10), ground: Uint8Array.of(plaza, plaza) },
    };
    const square = (x: number, z: number, size: number): ReadonlyArray<readonly [number, number]> => [[1024 + x, -512 + z], [1024 + x, -512 + z + size], [1024 + x + size, -512 + z + size], [1024 + x + size, -512 + z]];
    const lawn = { polygon: square(0, 0, 40), change: [[yard, grass], [plaza, path]] as const, pavers: true, kerbs: false }, back = { polygon: square(5, 5, 2), change: [[grass, yard]] as const, pavers: false, kerbs: false };
    const t = applyEdits(tile, { patches: [], clears: [], grounds: [lawn, back], planted: [[1024 + 8, -512 + 9, 1, 19], [1024 - 3, -512 + 9, 1, 19]] }), at = (x: number, z: number): number => t.ground[z * TILE_SIZE + x]!;
    expect([at(0, 0), at(39, 39), at(40, 39), at(5, 6), at(7, 6)]).toEqual([grass, grass, yard, yard, grass]);
    // The second polygon reaches over the edge; its middle lies outside.
    expect([...t.surfaces.ground]).toEqual([path, plaza]);
    expect(t.paving).toEqual([lawn]);
    expect(t.trees.count).toBe(plain.trees.count + 1);
    expect([...t.trees.xz.slice(-2), t.trees.kind.at(-1), t.trees.height.at(-1)]).toEqual([8, 9, 1, 19]);
    expect(tile.ground[0]).toBe(yard);
  });

  it('zones without a shape match nothing', () => {
    expect(inZone({}, 0, 0)).toBe(false);
  });
});
