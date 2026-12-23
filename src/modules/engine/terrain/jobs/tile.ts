import { defineJob } from '@core/jobs/index.ts';
import { HEIGHT_ROW, openTile } from '@kit/world/index.ts';
import { gridNormals, paintTile } from '../paint.ts';

export default defineJob<'terrain/tile'>(async (source) => {
  const { heights, ground } = await openTile(source);
  const normals = gridNormals(heights, HEIGHT_ROW, HEIGHT_ROW, 4, 1), tint = paintTile(ground);
  let low = Infinity, high = -Infinity;
  for (const y of heights) {
    if (y < low) low = y;
    if (y > high) high = y;
  }
  return { output: { normals, tint, low, high }, transfer: [normals.buffer, tint.buffer] as ArrayBuffer[] };
});
