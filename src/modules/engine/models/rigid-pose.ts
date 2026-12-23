import { Bone, Matrix4, Skeleton, type Object3D } from 'three/webgpu';

const IDENTITY = new Matrix4();

/**
 * Moves the nodes of a merged model: one bone per node, every vertex belongs to exactly one bone.
 *
 * The matrices are relative to the model instead of the world. World matrices are sent as 32-bit floats and
 * at 20 km from the origin a wheel would tremble by millimetres. The texture is only sent again when a node
 * really moved, so parked cars cost nothing.
 */
export class RigidPose extends Skeleton {
  /** Bone number of the parent, -1 for the root. */
  readonly #parents: number[];
  readonly #m = new Matrix4();

  /** `nodes[0]` is the root of the model; parents come before their children. */
  constructor(nodes: readonly Object3D[]) {
    super(nodes as unknown as Bone[], nodes.map(() => IDENTITY));
    this.#parents = nodes.map((n, i) => (i === 0 ? -1 : nodes.indexOf(n.parent!)));
    this.computeBoneTexture();
    this.update();
  }

  override update(): void {
    const out = this.boneMatrices as Float32Array;
    let changed = false;
    for (let i = 0; i < this.bones.length; i++) {
      const node = this.bones[i]!, m = this.#m, p = this.#parents[i]!;
      if (p < 0) m.identity();
      else {
        m.fromArray(out, p * 16).multiply(node.matrix);
        // Hidden parts shrink to a point.
        if (!node.visible) m.makeScale(0, 0, 0);
      }
      const e = m.elements;
      for (let k = 0; k < 16; k++) {
        const at = i * 16 + k, v = Math.fround(e[k]!);
        if (out[at] === v) continue;
        out[at] = v;
        changed = true;
      }
    }
    if (changed && this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}
