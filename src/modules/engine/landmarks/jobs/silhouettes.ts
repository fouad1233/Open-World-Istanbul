import type { LandmarkSource, Silhouette, SilhouetteMeshes } from '@contracts/ext/landmarks.ts';
import { defineJob } from '@core';
import { glowSeeds } from '@kit/materials/glow-seeds.ts';
import { buildModel } from '@kit/model/index.ts';
import { loadBuilder } from '../bake/builders.ts';
import { coarsen } from '../bake/coarse.ts';
import { addSkirt, feetOf } from '../bake/feet.ts';
import { flatten } from '../bake/flatten.ts';
import { meshBuffers } from '../bake/transfer.ts';

async function silhouette({ file, id }: LandmarkSource): Promise<Silhouette> {
  const builder = await loadBuilder(file);
  // Signs cannot be read from here, and no other class is worth a draw call of its own for them.
  const { sign: _, ...full } = flatten(buildModel((b) => builder.build(b, { lod: 2 }), { lod: 2, seed: id })).nodes[0]!.meshes as SilhouetteMeshes;
  if (!Object.keys(full).length) throw new Error('nothing is drawn at LOD 2');
  for (const m of Object.values(full)) m.materials = glowSeeds(m.materials, m.positions, m.indices);
  const feet = feetOf(full);
  addSkirt(full);
  return { full, coarse: Object.fromEntries(Object.entries(full).map(([cls, m]) => [cls, coarsen(m)]).filter(([, m]) => (m as { indices: Uint32Array }).indices.length)), feet };
}

export default defineJob<'landmarks/silhouettes'>(async (sources) => {
  const transfer = new Set<Transferable>(), output: Array<Silhouette | { error: string }> = [];
  for (const source of sources) {
    try {
      const s = await silhouette(source);
      meshBuffers(s.coarse, meshBuffers(s.full, transfer)).add(s.feet.buffer as ArrayBuffer);
      output.push(s);
    } catch (error) {
      output.push({ error: error instanceof Error ? error.message : String(error) });
    }
  }
  return { output, transfer: [...transfer] };
});
