/** Joints and bones that people of one sex and age share: build changes the flesh, not the skeleton. */
import { BONE_COUNT, boneIndex } from '@kit/person/skeleton.ts';
import { ClipLibrary, GRIP, makeRig, writeMatrices, type Pose, type Rig } from '@kit/person/motion/index.ts';
import { GRIP_L, GRIP_R } from './format.ts';

export class BodyClass {
  readonly key: string;
  readonly joints: Float32Array;
  readonly inverseBind: Float32Array;
  readonly rig: Rig;
  readonly library: ClipLibrary;
  /** 26 x 3: where the joints are in the bind pose. A skin matrix takes them to where they are now. */
  readonly origins = new Float32Array(BONE_COUNT * 3);
  /** Two column-major 4x4: fist -> bind pose, right and left. */
  readonly #fists: readonly [Float32Array, Float32Array];

  constructor(key: string, joints: Float32Array, inverseBind: Float32Array) {
    this.key = key;
    this.joints = joints;
    this.inverseBind = inverseBind;
    this.rig = makeRig(joints);
    this.library = new ClipLibrary(this.rig);
    for (let b = 0; b < BONE_COUNT; b++) this.#back(b, 0, 0, 0, this.origins, b * 3);
    this.#fists = [this.#fist(boneIndex['hand.r'], -1), this.#fist(boneIndex['hand.l'], 1)];
  }

  /** Point of a bone -> bind pose. The upper 3x3 of `inverseBind` is a rotation, so its inverse is its transpose. */
  #back(bone: number, x: number, y: number, z: number, out: Float32Array, o: number): void {
    const m = this.inverseBind, i = bone * 16;
    x -= m[i + 12]!;
    y -= m[i + 13]!;
    z -= m[i + 14]!;
    for (let k = 0; k < 3; k++) out[o + k] = m[i + k * 4]! * x + m[i + k * 4 + 1]! * y + m[i + k * 4 + 2]! * z;
  }

  /** The hand hangs in the canonical pose; a thing points away along the fingers (-Z), its top towards the thumb (+Y). */
  #fist(bone: number, palm: 1 | -1): Float32Array {
    const out = new Float32Array(16), at: [number, number, number] = [palm * GRIP.palm, -GRIP.along, -GRIP.thumb], p = new Float32Array(3), o = new Float32Array(3);
    this.#back(bone, ...at, o, 0);
    for (const [axis, x, y, z] of [[0, 1, 0, 0], [1, 0, 0, -1], [2, 0, 1, 0]] as const) {
      this.#back(bone, at[0] + x, at[1] + y, at[2] + z, p, 0);
      for (let k = 0; k < 3; k++) out[axis * 4 + k] = p[k]! - o[k]!;
    }
    out.set(o, 12);
    out[15] = 1;
    return out;
  }

  /** One row of the tables: 26 skin matrices and the two fists, three lines of four floats each. */
  writeRow(out: Float32Array, o: number, pose: Pose): void {
    writeMatrices(out, o, pose, this.rig, this.inverseBind);
    for (const [grip, bone, fist] of [[GRIP_R, boneIndex['hand.r'], this.#fists[0]], [GRIP_L, boneIndex['hand.l'], this.#fists[1]]] as const) {
      for (let r = 0; r < 3; r++) {
        const m = o + bone * 12 + r * 4, to = o + grip * 12 + r * 4;
        for (let c = 0; c < 4; c++) out[to + c] = out[m]! * fist[c * 4]! + out[m + 1]! * fist[c * 4 + 1]! + out[m + 2]! * fist[c * 4 + 2]! + (c === 3 ? out[m + 3]! : 0);
      }
    }
  }
}
