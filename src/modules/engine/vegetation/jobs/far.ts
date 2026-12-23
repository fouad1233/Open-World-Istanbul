import { defineJob } from '@core/jobs/index.ts';
import { farWoods } from '../far-woods.ts';

export default defineJob<'vegetation/far'>((input) => {
  const output = farWoods(input);
  return { output, transfer: [output.data.buffer, output.bounds.buffer, output.tiles.buffer] as ArrayBuffer[] };
});
