import { defineJob } from '@core/jobs/index.ts';
import { loadInterior } from '../catalogue.ts';
import { buffersOf, buildRoom } from '../room-builder.ts';

export default defineJob<'interiors/build'>(async ({ id, seed }) => {
  const output = buildRoom(await loadInterior(id), seed);
  return { output, transfer: buffersOf(output) };
});
