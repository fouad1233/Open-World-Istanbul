import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import { normalWorld } from 'three/tsl';
import { letsLightThrough } from '@kit/render/index.ts';

const PLAIN: ReadonlySet<unknown> = new Set([MeshStandardNodeMaterial.prototype.setupLightingModel, MeshPhysicalNodeMaterial.prototype.setupLightingModel]);

/**
 * Where a surface turns away from the sun its light is multiplied with zero, so nobody has to ask for shadows and clouds there: half of all walls.
 * `null` for materials that let light through or bend it in their own way: skin, leaves, water, varnish.
 */
export function facesSun(builder: NodeBuilder, toSun: Node<'vec3'>): Node<'bool'> | null {
  const m = builder.material as MeshPhysicalNodeMaterial, thin = letsLightThrough.get(m), faces = normalWorld.dot(toSun).greaterThan(0) as Node<'bool'>;
  if (thin) return faces.or(thin.greaterThan(0)) as Node<'bool'>;
  return PLAIN.has(m.setupLightingModel) && !m.clearcoatNode && !m.clearcoat && !m.receivedShadowPositionNode ? faces : null;
}
