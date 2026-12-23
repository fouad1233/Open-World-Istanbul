import { defineJob } from '@core';
import { buildModel } from '@kit/model/index.ts';
import { loadBuilder } from '../bake/builders.ts';
import { splitColliders } from '../bake/colliders.ts';
import { flatten } from '../bake/flatten.ts';
import { modelBuffers } from '../bake/transfer.ts';

/** Repeated parts with more triangles than this in all keep their own instanced draw call. */
const COPY_LIMIT = 30_000;

/** Builds one landmark for the viewer who stands near it. */
export default defineJob<'landmarks/build'>(async ({ file, id, lod }) => {
  const builder = await loadBuilder(file), live = typeof builder.live === 'function';
  const built = buildModel((b) => builder.build(b, { lod }), { lod, seed: id });
  // Only a behaviour can move nodes, and it runs at LOD 0.
  const flat = live && lod === 0 && built.nodes.length > 1 ? built : flatten(built, COPY_LIMIT);
  // Collision boxes of the entry are module constants of the builder: copy them, the buffers move away.
  const model = { ...flat, colliders: splitColliders([...flat.colliders, ...structuredClone(builder.colliders ?? [])]) };
  return { output: { model, live }, transfer: modelBuffers(model) };
});
