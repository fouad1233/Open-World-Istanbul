import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { TileData, TileKey, TileSource } from '@contracts';
import { parseTileKey } from '@core';
import { PLANTS, SHAPES } from '@kit/plants/index.ts';
import { insideRing, isLaid, openTile, pavedCells } from '@kit/world/index.ts';
import { plantTile } from './scatter.ts';

const ROOT = new URL('../../../../public/worlds/istanbul/tiles/', import.meta.url), TILES = existsSync(ROOT) ? readdirSync(ROOT).filter((f) => f.endsWith('.owt')) : [];

/** Is there paving at one of these points? Asked of the polygons themselves, not of the raster that the planter reads. */
function pavedAt(tile: TileData): (points: ReadonlyArray<readonly [number, number]>) => boolean {
  const { surfaces: s } = tile, all = Array.from({ length: s.count }, (_, p) => p).filter((p) => isLaid[s.ground[p]!]).map((p) => {
    const rings = Array.from({ length: s.polyStart[p + 1]! - s.polyStart[p]! }, (_, r) => {
      const from = s.ringStart[s.polyStart[p]! + r]!, to = s.ringStart[s.polyStart[p]! + r + 1]!;
      return Array.from({ length: to - from }, (_, i) => [s.xz[(from + i) * 2]!, s.xz[(from + i) * 2 + 1]!] as [number, number]);
    }), xs = rings[0]!.map((v) => v[0]), zs = rings[0]!.map((v) => v[1]);
    return { rings, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
  });
  return (points) => all.some((a) => points.some(([x, z]) => x > a.x0 && z > a.z0 && x < a.x1 && z < a.z1 && insideRing(a.rings[0]!, x, z) && !a.rings.slice(1).some((h) => insideRing(h, x, z))));
}

/** Undersides and tops of the bridges over a point. */
function decksAt({ decks }: TileData): (x: number, z: number) => Array<[under: number, top: number]> {
  const all = decks.flatMap(({ positions: p, indices, thickness }) => Array.from({ length: indices.length / 3 }, (_, t) => {
    const [a, b, c] = [0, 1, 2].map((k) => indices[t * 3 + k]! * 3) as [number, number, number];
    return { a: [p[a]!, p[a + 1]!, p[a + 2]!] as const, b: [p[b]!, p[b + 1]!, p[b + 2]!] as const, c: [p[c]!, p[c + 1]!, p[c + 2]!] as const, thickness };
  }));
  return (x, z) => all.flatMap(({ a, b, c, thickness }) => {
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(area) < 0.01) return [];
    const u = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area, v = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area;
    if (u < 0 || v < 0 || u + v > 1) return [];
    const y = a[1] + (c[1] - a[1]) * u + (b[1] - a[1]) * v;
    return [[y - thickness, y] as [number, number]];
  });
}

/** OWI_EVERY=1 looks at the whole map (minutes), the usual run at every 60th tile. */
it.runIf(TILES.length)('no bush, bed or planted tree of the real map stands on paving or leans over it, no crown grows into a bridge', async () => {
  const every = Number(process.env.OWI_EVERY ?? 60), part = Number(process.env.OWI_PART ?? 0), count = { tiles: 0, bushes: 0, on: 0, over: 0, trees: 0, treesOn: 0, inBridge: 0 };
  for (let n = part; n < TILES.length; n += every) {
    const key = TILES[n]!.slice(0, -4) as TileKey, b = readFileSync(new URL(TILES[n]!, ROOT));
    const source = { key, ...parseTileKey(key), bytes: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), poiTypes: [], patches: [], clears: [], districts: {}, overrides: {} } as unknown as TileSource;
    const tile = await openTile(source), paved = pavedAt(tile), decks = decksAt(tile);
    count.tiles++;
    for (const p of plantTile(tile, source, 1, pavedCells(tile))) {
      const s = SHAPES[p.shape]!, low = ['shrub', 'tulips'].includes(PLANTS[s.plant]!.id), x = p.x - tile.x, z = p.z - tile.z, r = s.radius * p.scale * 0.9;
      if (!low && tile.decks.length && [0, 0.5, 1].some((share) => Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).some((turn) => decks(x + Math.cos(turn) * r * share, z + Math.sin(turn) * r * share).some(([under, top]) => top > p.y + 0.7 && under < p.y + s.height * p.scale)))) count.inBridge++;
      const mapped = !low && Array.from({ length: tile.trees.count }, (_, i) => i).some((i) => Math.hypot(tile.trees.xz[i * 2]! - x, tile.trees.xz[i * 2 + 1]! - z) < 0.01);
      if (mapped) continue;
      if (low) count.bushes++;
      else count.trees++;
      const on = paved([[x, z]]);
      if (low && on) count.on++;
      if (!low && on) count.treesOn++;
      if (low && paved(Array.from({ length: 8 }, (_, i) => [x + Math.cos((i * Math.PI) / 4) * r, z + Math.sin((i * Math.PI) / 4) * r] as const))) count.over++;
    }
  }
  if (process.env.OWI_EVERY) console.log('plants on paving', JSON.stringify(count));
  expect([count.on, count.over, count.treesOn, count.inBridge]).toEqual([0, 0, 0, 0]);
}, 230_000);
