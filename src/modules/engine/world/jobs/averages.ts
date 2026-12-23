import { defineJob } from '@core/jobs/index.ts';
import { openColumns } from '@core/columns/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { averageHeight } from '../averages.ts';

export default defineJob<'world/averages'>(async ({ tiles, shapes }) => {
  // Only the height column is decoded, not the whole tile.
  const heights = await Promise.all(tiles.map(async (bytes) => {
    const c = await openColumns<{ tx: number; tz: number }>(bytes);
    return { x: c.meta.tx * TILE_SIZE, z: c.meta.tz * TILE_SIZE, heights: c.floats('height') };
  }));
  return { output: shapes.map((s) => averageHeight(s, heights)) };
});
