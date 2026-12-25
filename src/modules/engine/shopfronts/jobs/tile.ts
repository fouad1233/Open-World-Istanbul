import '@contracts/ext/shopfronts.ts';
import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { shopsOf } from '../build/cells.ts';
import { frontRows } from '../build/fronts.ts';

export default defineJob<'shopfronts/tile'>(async (input) => {
  const tile = await openTile(input.source), shops = shopsOf(tile, input), fronts = frontRows(tile, shops);
  let low = Infinity, high = -Infinity;
  for (const { slot } of shops) {
    low = Math.min(low, slot.y);
    high = Math.max(high, slot.y + slot.height);
  }
  return { output: { fronts, low, high }, transfer: [fronts.buffer as ArrayBuffer] };
});
