import { defineJob } from '@core/jobs/index.ts';
import { paintBays } from '@kit/facade/index.ts';

export default defineJob<'buildings/bays'>(() => {
  const output = paintBays();
  return { output, transfer: [output.paint.buffer, output.relief.buffer] };
});
