import { defineJob } from '@core/jobs/index.ts';
import { openShore } from '@kit/waterfront/edge.ts';
import { groundIndex, HEIGHT_ROW, openTile, slivers } from '@kit/world/index.ts';
import { gridNormals, paintTile } from '../paint.ts';
import { calmBed, drawnHeights, stoneCells } from '../shore.ts';

export default defineJob<'terrain/tile'>(async (source) => {
  const tile = await openTile(source), { heights } = tile, ground = tile.ground.slice(), sea = groundIndex('sea');
  const edge = ground.includes(sea) ? await openShore(source) : null, strips = edge ? Uint32Array.from([...slivers(tile), ...stoneCells(ground, edge, sea)]) : slivers(tile);
  for (const c of strips) ground[c] = groundIndex('road');
  const normals = gridNormals(heights, HEIGHT_ROW, HEIGHT_ROW, 4, 1), tint = paintTile(ground);
  const drawn = drawnHeights(heights, edge);
  if (edge) calmBed(normals, heights, edge);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < drawn.length; i += 2) {
    const y = drawn[i]!;
    if (y < low) low = y;
    if (y > high) high = y;
  }
  return { output: { heights: drawn, normals, tint, low, high, slivers: strips }, transfer: [drawn.buffer, strips.buffer, normals.buffer, tint.buffer] as ArrayBuffer[] };
});
