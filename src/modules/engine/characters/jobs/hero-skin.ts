import { defineJob } from '@core/jobs/index.ts';
import { readHeroSkin } from '@kit/person/hero.ts';

export default defineJob<'characters/hero-skin'>(async ({ url, scale }) => {
  const output = await readHeroSkin(url, scale);
  return { output, transfer: [output.buffer] };
});
