import { defineJob } from '@core';
import '@contracts/ext/animals.ts';
import { bakeFamily } from '@kit/animal/bake.ts';

/** Shapes and movements of one skeleton family. */
export default defineJob<'animals/bake'>(({ family }) => {
  const output = bakeFamily(family);
  return { output, transfer: [output.motion.buffer, ...output.lods.flatMap((l) => [l.indices.buffer, l.uvs.buffer, l.shape.buffer])] };
});
