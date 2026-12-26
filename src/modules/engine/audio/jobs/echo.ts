import { defineJob } from '@core/jobs/define.ts';
import { impulseResponse, SPACES } from '../mix/impulse.ts';

export default defineJob<'audio/echo'>(({ space, rate }) => {
  const output = impulseResponse(SPACES[space], rate, space);
  return { output, transfer: output.map((c) => c.buffer) };
});
