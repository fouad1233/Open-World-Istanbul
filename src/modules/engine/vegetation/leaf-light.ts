import { DoubleSide, MeshStandardNodeMaterial, PhysicalLightingModel, type Node } from 'three/webgpu';
import { diffuseColor, normalView, vec3 } from 'three/tsl';

type Direct = PhysicalLightingModel['direct'];

/** Leaves let light through: a crown in front of the sun glows. `leaf` is 0 on wood. */
class LeafLight extends PhysicalLightingModel {
  readonly #leaf: Node<'float'>;

  constructor(leaf: Node<'float'>) {
    super();
    this.#leaf = leaf;
  }

  override direct(light: Parameters<Direct>[0], builder: Parameters<Direct>[1]): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as { lightDirection: Node<'vec3'>; lightColor: Node<'vec3'>; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } };
    const behind = normalView.dot(lightDirection).negate().mul(0.75).add(0.25).clamp();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(vec3(1.15, 1.1, 0.5)).mul(behind).mul(this.#leaf).mul(0.55 / Math.PI));
  }
}

/** Two-sided surface with light shining through where `leaf` is 1. */
export class LeafMaterial extends MeshStandardNodeMaterial {
  leaf: Node<'float'>;

  constructor(leaf: Node<'float'>) {
    super({ side: DoubleSide });
    this.leaf = leaf;
  }

  override setupLightingModel(): PhysicalLightingModel {
    return new LeafLight(this.leaf);
  }
}
