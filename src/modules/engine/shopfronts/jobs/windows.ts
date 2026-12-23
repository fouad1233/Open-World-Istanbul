import '@contracts/ext/shopfronts.ts';
import { defineJob } from '@core/jobs/index.ts';
import { paintWindows } from '../paint/themes.ts';

export default defineJob<'shopfronts/windows'>(({ scale }) => {
  const output = paintWindows(scale);
  return { output, transfer: [output.data.buffer] };
});
