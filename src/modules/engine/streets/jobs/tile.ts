import type { StreetTile } from '@contracts/ext/streets.ts';
import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { buildStreets } from '../build/build.ts';

export default defineJob<'streets/tile'>(async ({ source, bridges }) => {
  const output = buildStreets(await openTile(source), bridges);
  return { output, transfer: buffers(output) };
});

function buffers(t: StreetTile): ArrayBuffer[] {
  const out: ArrayBuffer[] = [], add = (a: ArrayBufferView | undefined): void => {
    if (a) out.push(a.buffer as ArrayBuffer);
  };
  for (const m of [t.ground, t.marks, t.solid, t.screens]) if (m) for (const a of [m.positions, m.normals, m.uvs, m.data, m.indices, m.materials]) add(a);
  for (const c of [...t.firm, ...t.raised]) add(c.positions), add(c.indices), add(c.boxes);
  return out;
}
