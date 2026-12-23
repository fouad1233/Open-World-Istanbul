import { defineJob } from '@core/jobs/define.ts';
import { foamTexture, rippleTexture } from '../textures.ts';

export default defineJob<'water/textures'>(({ size }) => {
  const output = { ripples: rippleTexture(size), foam: foamTexture(size) };
  return { output, transfer: [output.ripples.buffer, output.foam.buffer] };
});
