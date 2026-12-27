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

/** OWI_EVERY=1 looks at the whole map (minutes), the usual run at every 60th tile. */
it.runIf(TILES.length)('no bush, bed or planted tree of the real map stands on paving or leans over it', async () => {
  const every = Number(process.env.OWI_EVERY ?? 60), part = Number(process.env.OWI_PART ?? 0), count = { tiles: 0, bushes: 0, on: 0, over: 0, trees: 0, treesOn: 0 };
  for (let n = part; n < TILES.length; n += every) {
    const key = TILES[n]!.slice(0, -4) as TileKey, b = readFileSync(new URL(TILES[n]!, ROOT));
    const source = { key, ...parseTileKey(key), bytes: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), poiTypes: [], patches: [], clears: [], districts: {}, overrides: {} } as unknown as TileSource;
    const tile = await openTile(source), paved = pavedAt(tile);
    count.tiles++;
    for (const p of plantTile(tile, source, 1, pavedCells(tile))) {
      const s = SHAPES[p.shape]!, low = ['shrub', 'tulips'].includes(PLANTS[s.plant]!.id), x = p.x - tile.x, z = p.z - tile.z, r = s.radius * p.scale * 0.9;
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
  expect([count.on, count.over, count.treesOn]).toEqual([0, 0, 0]);
}, 230_000);
