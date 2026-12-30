/** Woods on the hills beyond the loaded tiles, from the 8 m picture of the whole city. */
import type { FarData } from '@contracts';
import type { PlantBlocks } from '@contracts/ext/vegetation.ts';
import { firstShape, SHAPES, variants, type PlantId } from '@kit/plants/index.ts';
import { GROUND, TILE_SIZE } from '@kit/world/index.ts';
import { dice, toBlocks, type Plant } from './instance.ts';
import { drift } from './scatter.ts';

const COVER = GROUND.map((g) => (g.id === 'forest' || g.id === 'grove' ? 1 : g.id === 'cemetery' ? 0.8 : g.id === 'park' ? 0.5 : g.id === 'garden' ? 0.25 : g.id === 'scrub' ? 0.15 : 0));

/** One stand-in per `spacing` metres, sorted tile by tile. */
export function farWoods({ ground, heights, spacing }: Pick<FarData, 'heights' | 'ground'> & { spacing: number }): PlantBlocks & { tiles: Int16Array } {
  const byTile = new Map<string, Plant[]>(), w = ground.width * ground.cell, d = ground.height * ground.cell;
  const height = (x: number, z: number): number => {
    const gx = Math.min(heights.width - 1.001, Math.max(0, (x - heights.x) / heights.cell)), gz = Math.min(heights.height - 1.001, Math.max(0, (z - heights.z) / heights.cell)), i = Math.floor(gx), j = Math.floor(gz), k = j * heights.width + i, fx = gx - i, fz = gz - j;
    return (heights.data[k]! * (1 - fx) + heights.data[k + 1]! * fx) * (1 - fz) + (heights.data[k + heights.width]! * (1 - fx) + heights.data[k + heights.width + 1]! * fx) * fz;
  };
  for (let j = 0; j * spacing < d; j++) for (let i = 0; i * spacing < w; i++) {
    const x = ground.x + (i + dice(i, j, 1)) * spacing, z = ground.z + (j + dice(i, j, 2)) * spacing, gx = Math.floor((x - ground.x) / ground.cell), gz = Math.floor((z - ground.z) / ground.cell);
    if (gx >= ground.width || gz >= ground.height) continue;
    const cover = COVER[ground.data[gz * ground.width + gx]!]!;
    if (!cover || dice(x, z, 3) >= cover) continue;
    const cemetery = GROUND[ground.data[gz * ground.width + gx]!]!.id === 'cemetery', needles = drift(x, z, 90, 51) > 0.52;
    const id: PlantId = cemetery ? 'cypress' : needles ? (dice(x, z, 4) < 0.6 ? 'pine' : 'stone-pine') : dice(x, z, 4) < 0.8 ? 'street-tree' : 'linden';
    const shape = firstShape(id) + Math.floor(dice(x, z, 5) * (id === 'street-tree' ? 3 : variants(id)));
    const tx = Math.floor(x / TILE_SIZE), tz = Math.floor(z / TILE_SIZE), key = `${tx}_${tz}`;
    let list = byTile.get(key);
    if (!list) byTile.set(key, (list = []));
    list.push({ x, y: height(x, z) - 0.5, z, shape, yaw: dice(x, z, 6) * 6.28, scale: Math.min(1.6, (12 + 5 * dice(x, z, 7)) / SHAPES[shape]!.height), rank: dice(x, z, 8) });
  }
  const parts = [...byTile].map(([key, list]) => {
    const [tx, tz] = key.split('_').map(Number) as [number, number];
    return { tx, tz, blocks: toBlocks(list, [1.01], (s) => SHAPES[s]!.height, tx * TILE_SIZE, tz * TILE_SIZE) };
  });
  const total = parts.reduce((n, p) => n + p.blocks.bounds.length / 5, 0), data = new Float32Array(total * 256), bounds = new Float32Array(total * 5), tiles = new Int16Array(total * 2);
  let at = 0, count = 0;
  for (const { tx, tz, blocks } of parts) {
    data.set(blocks.data, at * 256);
    bounds.set(blocks.bounds, at * 5);
    for (let i = 0; i < blocks.bounds.length / 5; i++) tiles.set([tx, tz], (at + i) * 2);
    at += blocks.bounds.length / 5;
    count += blocks.count;
  }
  return { data, bounds, count, tiles };
}
