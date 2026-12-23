import { defineJob } from '@core/jobs/define.ts';
import { cloudNoise } from '../sky/cloud-noise.ts';

export default defineJob<'environment/cloud-noise'>(({ size }) => {
  const output = cloudNoise(size);
  return { output, transfer: [output.buffer] };
});
