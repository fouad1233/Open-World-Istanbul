import { defineJob } from '@core/jobs/index.ts';
import { readLayer } from '@kit/person/layer-file.ts';

export default defineJob<'characters/layer'>(async ({ url }) => {
  const output = await readLayer(url);
  return { output, transfer: [output.buffer] };
});
