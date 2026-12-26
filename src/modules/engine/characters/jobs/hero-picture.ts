import { defineJob } from '@core/jobs/index.ts';
import { readHeroPicture } from '@kit/person/hero.ts';

export default defineJob<'characters/hero-picture'>(async ({ urls, size }) => {
  const output = await readHeroPicture(urls, size);
  return { output, transfer: [output.buffer] };
});
