import { defineJob } from '@core/jobs/define.ts';
import { buildSeaMap } from '../sea-grid.ts';

/** Exposure, depth, current and coastline of the whole city from the coarse map. */
export default defineJob<'water/sea-map'>(({ heights, buildings }) => {
  const output = buildSeaMap(heights, buildings);
  return { output, transfer: [output.sea.buffer, output.current.buffer, output.coast.buffer] };
});
