import '@contracts/ext/shopfronts.ts';
import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { buildCell } from '../build/cells.ts';

export default defineJob<'shopfronts/cell'>(async (input) => {
  const output = buildCell(await openTile(input.source), input), transfer: Transferable[] = [];
  for (const part of [output.solid, output.goods, output.leds]) if (part) for (const a of Object.values(part)) transfer.push(a.buffer as ArrayBuffer);
  return { output, transfer };
});
