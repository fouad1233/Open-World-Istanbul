import { defineJob } from '@core';
import '@contracts/ext/animals.ts';
import { paintCoat } from '@kit/animal/coat/paint.ts';
import { COAT_SIZE } from '@kit/animal/shape/weave.ts';

export default defineJob<'animals/coats'>(({ layers }) => {
  const bytes = COAT_SIZE * COAT_SIZE * 4, output = new Uint8Array(bytes * layers.length);
  layers.forEach((layer, i) => paintCoat(layer, output, i * bytes));
  return { output, transfer: [output.buffer] };
});
