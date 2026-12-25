import type { MeshData } from '@contracts';
import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { buildRails } from '../tracks/build.ts';

export default defineJob<'rails/tile'>(async ({ source, ropes, thirdRail }) => {
  const output = buildRails(await openTile(source), ropes, thirdRail), list: ArrayBufferView[] = [output.wires, output.masts];
  for (const m of [output.solid, output.detail]) if (m) list.push(...Object.values(m as MeshData).filter((v) => ArrayBuffer.isView(v)));
  if (output.bed) list.push(output.bed.positions, output.bed.indices);
  return { output, transfer: list.map((v) => v.buffer as ArrayBuffer) };
});
