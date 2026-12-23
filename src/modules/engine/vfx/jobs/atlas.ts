import { defineJob } from '@core';
import { paintSheet } from '../atlas/paint.ts';

export default defineJob<'vfx/atlas'>(({ cell }) => {
  const sheet = paintSheet(cell);
  return { output: sheet, transfer: [sheet.sprites.buffer, sheet.noise.buffer] };
});
