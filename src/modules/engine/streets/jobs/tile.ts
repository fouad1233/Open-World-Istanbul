import type { StreetTile } from '@contracts/ext/streets.ts';
import { defineJob } from '@core/jobs/index.ts';
import { openShore } from '@kit/waterfront/edge.ts';
import { groundIndex, openTile } from '@kit/world/index.ts';
import { buildStreets } from '../build/build.ts';

export default defineJob<'streets/tile'>(async ({ source, bridges }) => {
  const tile = await openTile(source), shore = tile.ground.includes(groundIndex('sea')) ? await openShore(source) : null;
  const output = buildStreets(tile, bridges, shore?.walls);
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
