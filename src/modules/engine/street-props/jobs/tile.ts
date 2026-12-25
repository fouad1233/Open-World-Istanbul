import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { planTile } from '../plan/plan.ts';

export default defineJob<'street-props/tile'>(async (input) => {
  const output = planTile(input, await openTile(input.source)), { kind, place, cells, signals } = output;
  return { output, transfer: [kind.buffer, place.buffer, cells.buffer, signals.buffer] as ArrayBuffer[] };
});
