import { defineJob } from '@core/jobs/index.ts';
import { farSurface } from '../far-surface.ts';
import { noiseImage } from '../noise-image.ts';

export default defineJob<'terrain/far'>((input) => {
  const surface = farSurface(input), noise = noiseImage();
  return { output: { surface, noise }, transfer: [surface.heights.buffer, surface.normals.buffer, surface.tint.buffer, noise.buffer] as ArrayBuffer[] };
});
