import { defineJob } from '@core/jobs/index.ts';
import { openRoads } from '@kit/world/index.ts';
import widths from '../../../../../worlds/istanbul/widths.json' with { type: 'json' };
import lights from '../data/lights.json' with { type: 'json' };
import { buildGraph } from '../graph/build.ts';

/** Widths that somebody measured, by map id. The compiler reads the same table (`extract.py`), so paving and lanes agree. */
const MEASURED: Readonly<Record<string, number>> = widths;

export default defineJob<'roads/open'>(async (bytes) => {
  const roads = await openRoads(bytes);
  roads.edges.osm.forEach((id, e) => void (roads.edges.width[e] = MEASURED[id] ?? roads.edges.width[e]!));
  const output = buildGraph(roads, lights), { nodes, edges, points, grid, reach, along, length, ends, touch, touchStart } = output;
  const buffers = new Set<ArrayBuffer>();
  for (const v of [...Object.values(nodes), ...Object.values(edges), ...Object.values(points), ...Object.values(grid), ...Object.values(reach), along, length, ends, touch, touchStart])
    if (ArrayBuffer.isView(v)) buffers.add(v.buffer as ArrayBuffer);
  return { output, transfer: [...buffers] };
});
