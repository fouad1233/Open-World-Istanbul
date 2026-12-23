import { defineJob } from '@core/jobs/index.ts';
import { buildShapes } from '../shapes.ts';

export default defineJob<'vegetation/shapes'>(() => {
  const output = buildShapes();
  return { output, transfer: [output.vertices.buffer, output.sizes.buffer] as ArrayBuffer[] };
});
