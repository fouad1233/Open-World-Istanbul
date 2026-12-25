import '@contracts/ext/shopfronts.ts';
import { defineJob } from '@core/jobs/index.ts';
import { paintTexts } from '../paint/lettering.ts';

export default defineJob<'shopfronts/texts'>(({ texts }) => {
  const output = paintTexts(texts);
  return { output, transfer: [output.field.buffer, output.sizes.buffer] };
});
