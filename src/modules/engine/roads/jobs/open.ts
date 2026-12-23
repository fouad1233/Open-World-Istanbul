import { defineJob } from '@core/jobs/index.ts';
import { openRoads } from '@kit/world/index.ts';
import lights from '../data/lights.json' with { type: 'json' };
import { buildGraph } from '../graph/build.ts';

export default defineJob<'roads/open'>(async (bytes) => {
  const output = buildGraph(await openRoads(bytes), lights), { nodes, edges, points, grid, reach, along, length, ends, touch, touchStart } = output;
  const buffers = new Set<ArrayBuffer>();
  for (const v of [...Object.values(nodes), ...Object.values(edges), ...Object.values(points), ...Object.values(grid), ...Object.values(reach), along, length, ends, touch, touchStart])
    if (ArrayBuffer.isView(v)) buffers.add(v.buffer as ArrayBuffer);
  return { output, transfer: [...buffers] };
});
