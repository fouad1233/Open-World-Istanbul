import { defineJob } from '@core/jobs/define.ts';
import { buildShoreField } from '../shore-field.ts';

export default defineJob<'water/shore'>((input) => {
  const output = buildShoreField(input);
  return { output, transfer: [output.buffer] };
});
