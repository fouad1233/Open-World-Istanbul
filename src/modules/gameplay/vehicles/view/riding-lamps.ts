import { Matrix4, type BufferAttribute, type Object3D } from 'three/webgpu';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import { toMatrix4, type Mat } from '@kit/model/matrix.ts';

interface Part {
  node: Object3D;
  from: number;
  to: number;
  /** From the resting model to the resting part. */
  back: Matrix4;
  last: Matrix4;
}

const NOWHERE = new Matrix4().makeScale(0, 0, 0);
/** Equal to no real place. */
const NEVER = new Matrix4().makeScale(-1, -1, -1);

/** All lamps of a vehicle are one mesh in the frame of the model. Those on a handlebar or a boot lid are carried along here. */
export class RidingLamps {
  readonly #parts: Part[] = [];
  readonly #rest: Float32Array;
  readonly #position: BufferAttribute;
  readonly #root: Object3D;
  readonly #m = new Matrix4();

  /** `position` must belong to this copy alone. */
  constructor(model: VehicleModel, root: Object3D, node: (name: string) => Object3D | undefined, rest: ReadonlyMap<string, Mat>, position: BufferAttribute) {
    this.#root = root;
    this.#rest = model.lampMesh!.positions;
    this.#position = position;
    for (const p of model.lampParts) {
      const o = node(p.node), m = rest.get(p.node);
      if (o && m) this.#parts.push({ node: o, from: p.from, to: p.to, back: new Matrix4().fromArray(toMatrix4(m)).invert(), last: NEVER.clone() });
    }
  }

  /** The vertices are back at rest: carry them again. */
  reset(): void {
    for (const p of this.#parts) p.last.copy(NEVER);
  }

  update(): void {
    let changed = false;
    for (const p of this.#parts) {
      const m = this.#where(p.node).multiply(p.back);
      if (m.equals(p.last)) continue;
      p.last.copy(m);
      changed = true;
      const e = m.elements, r = this.#rest, out = this.#position.array;
      for (let i = p.from * 3; i < p.to * 3; i += 3) {
        const x = r[i]!, y = r[i + 1]!, z = r[i + 2]!;
        out[i] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!;
        out[i + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
        out[i + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
      }
    }
    if (changed) this.#position.needsUpdate = true;
  }

  /** Place of a node in the frame of the model; a torn-off part takes its lamps along. */
  #where(node: Object3D): Matrix4 {
    const m = this.#m.identity();
    for (let o: Object3D | null = node; o && o !== this.#root; o = o.parent) {
      if (!o.visible) return m.copy(NOWHERE);
      o.updateMatrix();
      m.premultiply(o.matrix);
    }
    return m;
  }
}
