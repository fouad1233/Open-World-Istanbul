import { defineJob } from '@core/jobs/define.ts';
import { render } from '../sounds/recipes.ts';

export default defineJob<'ambience/bake'>(({ name, variant }) => {
  const output = render(name, variant);
  return { output, transfer: [output.samples.buffer] };
});
