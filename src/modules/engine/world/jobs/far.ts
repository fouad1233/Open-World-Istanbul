import { defineJob } from '@core/jobs/index.ts';
import { openFar } from '@kit/world/index.ts';
import { buffersOf } from '../buffers.ts';

export default defineJob<'world/far'>(async (bytes) => {
  const output = await openFar(bytes);
  return { output, transfer: buffersOf(output) };
});
