import type { ColliderShape, ModelBuilderApi } from '@contracts';
import { buildModel } from '../model/index.ts';

/**
 * Collision bodies of a boat for `VehicleDef.colliders`: runs the builder at its cheapest level, where every part
 * still reports what people walk on and bump into. `get colliders() { return boatColliders('ferry', draw); }`
 */
export function boatColliders(id: string, draw: (b: ModelBuilderApi) => void): readonly ColliderShape[] {
  let shapes = cache.get(id);
  if (!shapes) cache.set(id, (shapes = buildModel(draw, { lod: 2 }).colliders));
  return shapes;
}

const cache = new Map<string, readonly ColliderShape[]>();
