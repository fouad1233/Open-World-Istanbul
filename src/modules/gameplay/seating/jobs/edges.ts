import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { edgeSeats } from '../edges.ts';

export default defineJob<'seating/edges'>(async (source) => {
  const output = edgeSeats(await openTile(source));
  return { output, transfer: [output.buffer as ArrayBuffer] };
});
