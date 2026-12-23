import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { buildTileIndex } from '../tile-index.ts';
import { buffersOf } from '../buffers.ts';

export default defineJob<'world/open'>(async (source) => {
  const tile = await openTile(source);
  // The cache of this worker keeps the original for the layer jobs that follow; the copy moves to the main thread.
  const output = { data: structuredClone(tile), index: buildTileIndex(tile) };
  return { output, transfer: buffersOf(output) };
});
