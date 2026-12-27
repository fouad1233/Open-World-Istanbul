import { defineJob } from '@core/jobs/index.ts';
import { groundIndex, HEIGHT_ROW, openTile, slivers } from '@kit/world/index.ts';
import { gridNormals, paintTile } from '../paint.ts';

export default defineJob<'terrain/tile'>(async (source) => {
  const tile = await openTile(source), { heights } = tile, ground = tile.ground.slice(), strips = slivers(tile);
  for (const c of strips) ground[c] = groundIndex('island');
  const normals = gridNormals(heights, HEIGHT_ROW, HEIGHT_ROW, 4, 1), tint = paintTile(ground);
  let low = Infinity, high = -Infinity;
  for (const y of heights) {
    if (y < low) low = y;
    if (y > high) high = y;
  }
  return { output: { normals, tint, low, high, slivers: strips }, transfer: [strips.buffer, normals.buffer, tint.buffer] as ArrayBuffer[] };
});
