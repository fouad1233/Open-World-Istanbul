import { defineJob } from '@core/jobs/index.ts';
import { packFar } from '../far/pack.ts';

export default defineJob<'buildings/far'>(({ buildings, styles }) => {
  const output = packFar(buildings, styles);
  return { output, transfer: [output.boxes.buffer, output.order.buffer, output.steps.buffer, output.mosques.buffer, output.high.buffer, output.rest.buffer, output.roofs.buffer] as ArrayBuffer[] };
});
