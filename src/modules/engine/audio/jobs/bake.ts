import { defineJob } from '@core/jobs/define.ts';
import { bake } from '../dsp/bake.ts';

export default defineJob<'audio/bake'>(({ id, variant }) => {
  const output = bake(id, variant);
  return { output, transfer: output.channels.map((c) => c.buffer) };
});
