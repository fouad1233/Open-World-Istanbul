import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { buildShell } from '../shell/shell.ts';
import { buffersOf } from '../shell/soup.ts';

export default defineJob<'buildings/shell'>(async ({ source, styles, level }) => {
  const output = buildShell(await openTile(source), styles, source.overrides, level === 'near');
  return { output, transfer: [output.walls.buffer as ArrayBuffer, ...buffersOf(output.roofs, ...output.colliders)] };
});
