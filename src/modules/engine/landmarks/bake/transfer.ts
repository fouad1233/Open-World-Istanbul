import type { ColliderShape, MeshData, ModelData } from '@contracts';

type Meshes = Partial<Record<string, MeshData>>;

export function meshBuffers(meshes: Meshes, out = new Set<Transferable>()): Set<Transferable> {
  for (const m of Object.values(meshes)) for (const a of Object.values(m!)) out.add((a as Float32Array).buffer as ArrayBuffer);
  return out;
}

const shapeBuffers = (s: ColliderShape, out: Set<Transferable>): void => {
  if (s.shape === 'mesh') out.add(s.positions.buffer as ArrayBuffer).add(s.indices.buffer as ArrayBuffer);
  else if (s.shape === 'hull') out.add(s.points.buffer as ArrayBuffer);
};

/** All buffers of a model, so it moves out of the worker instead of being copied. */
export function modelBuffers(data: ModelData): Transferable[] {
  const out = new Set<Transferable>();
  for (const n of data.nodes) meshBuffers(n.meshes, out);
  for (const i of data.instances) meshBuffers(i.node.meshes, out).add(i.matrices.buffer as ArrayBuffer);
  for (const c of data.colliders) shapeBuffers(c, out);
  return [...out];
}
