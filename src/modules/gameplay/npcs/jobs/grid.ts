import '@contracts/ext/npcs.ts';
import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { paintFootGrid } from '../nav/paint.ts';

export default defineJob<'npcs/grid'>(async ({ source, ways }) => {
  const output = paintFootGrid(await openTile(source), ways);
  return { output, transfer: [output.cells.buffer as ArrayBuffer, output.squares.buffer as ArrayBuffer, output.waterside.buffer as ArrayBuffer] };
});
