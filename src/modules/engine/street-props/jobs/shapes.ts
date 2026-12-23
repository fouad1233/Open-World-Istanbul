import type { PropShape } from '@contracts/ext/street-props.ts';
import { defineJob } from '@core/jobs/index.ts';
import { buildShape } from '../shapes/build.ts';

export default defineJob<'street-props/shapes'>((kinds) => {
  const output = kinds.map(buildShape).filter((s): s is PropShape => s !== null);
  // The levels of a plain prop may share arrays.
  const buffers = new Set<ArrayBuffer>();
  for (const { lods } of output) for (const lod of lods) for (const m of Object.values(lod)) for (const a of [m.positions, m.normals, m.uvs, m.colors, m.materials, m.indices]) buffers.add(a.buffer as ArrayBuffer);
  return { output, transfer: [...buffers] };
});
