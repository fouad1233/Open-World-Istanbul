import type { Vec3 } from '@contracts';
import { multiply, point, type Mat } from '../../model/matrix.ts';

/** Rotation in the order yaw, pitch, roll (the way an animal would describe it) with position and scale. */
export function frame(at: Vec3, pitch: number, yaw: number, roll: number, sx = 1, sy = 1, sz = 1): Mat {
  const cx = Math.cos(pitch), x = Math.sin(pitch), cy = Math.cos(yaw), y = Math.sin(yaw), cz = Math.cos(roll), z = Math.sin(roll);
  return Float64Array.of(
    (cy * cz + y * x * z) * sx, cx * z * sx, (cy * x * z - y * cz) * sx,
    (y * x * cz - cy * z) * sy, cx * cz * sy, (y * z + cy * x * cz) * sy,
    y * cx * sz, -x * sz, cy * cx * sz,
    at[0], at[1], at[2],
  );
}

/** Direction only: no translation. */
export function turn(m: Mat, v: Vec3): Vec3 {
  return [m[0]! * v[0] + m[3]! * v[1] + m[6]! * v[2], m[1]! * v[0] + m[4]! * v[1] + m[7]! * v[2], m[2]! * v[0] + m[5]! * v[1] + m[8]! * v[2]];
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const vec = { sub, add, cross, dot, unit };

/** Matrix whose rotation carries the pair (direction, side) of the bind pose onto the solved pair. */
function aim(at: Vec3, bindDir: Vec3, bindSide: Vec3, dir: Vec3, side: Vec3): Mat {
  const basis = (d: Vec3, s: Vec3): [Vec3, Vec3, Vec3] => {
    const n = unit(cross(d, s));
    return [d, unit(cross(n, d)), n];
  };
  const a = basis(unit(bindDir), bindSide), b = basis(unit(dir), side);
  const m = new Float64Array(12);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = b[0][r]! * a[0][c]! + b[1][r]! * a[1][c]! + b[2][r]! * a[2][c]!;
  m[9] = at[0];
  m[10] = at[1];
  m[11] = at[2];
  return m;
}

/** One animal being posed: world matrices of all bones, computed parent first. */
export class Skeleton {
  readonly parents: readonly number[];
  readonly bind: readonly Vec3[];
  readonly world: Mat[];

  constructor(bones: ReadonlyArray<readonly [string, number]>, bind: readonly Vec3[]) {
    this.parents = bones.map(([, p]) => p);
    this.bind = bind;
    this.world = bind.map((b) => frame(b, 0, 0, 0));
  }

  /** Places a bone by rotation relative to its parent; `shift` moves the joint in the parent's frame. */
  set(bone: number, pitch = 0, yaw = 0, roll = 0, shift: Vec3 = [0, 0, 0], scale: Vec3 = [1, 1, 1]): void {
    const p = this.parents[bone]!, b = this.bind[bone]!;
    const at: Vec3 = p < 0 ? add(b, shift) : add(sub(b, this.bind[p]!), shift);
    const local = frame(at, pitch, yaw, roll, ...scale);
    this.world[bone] = p < 0 ? local : multiply(this.world[p]!, local);
  }

  at(bone: number): Vec3 {
    const m = this.world[bone]!;
    return [m[9]!, m[10]!, m[11]!];
  }

  /**
   * Bends a leg so that its toe joint reaches `ball`. The chain is upper, lower, pastern, toes; `lean` pitches the pastern
   * from its bind direction and `toe` pitches the toes from flat. `knee` = +1 bends forwards (hind leg), -1 backwards (elbow).
   * A target out of reach first straightens the pastern, then the leg stays short of it.
   */
  reach(upper: number, ball: Vec3, lean: number, toe: number, knee: 1 | -1, outward = 0): void {
    const [a, b, c, d] = [this.bind[upper]!, this.bind[upper + 1]!, this.bind[upper + 2]!, this.bind[upper + 3]!];
    const parent = this.world[this.parents[upper]!]!;
    const hip = point(parent, ...sub(a, this.bind[this.parents[upper]!]!));
    const la = Math.hypot(...sub(b, a)), lb = Math.hypot(...sub(c, b)), lc = Math.hypot(...sub(d, c));
    const rest = unit(sub(c, d));
    const cs = Math.cos(lean), sn = Math.sin(lean);
    const wanted: Vec3 = [rest[0], rest[1] * cs - rest[2] * sn, rest[1] * sn + rest[2] * cs];
    const straight = unit(sub(hip, ball));
    let ankle: Vec3 = [0, 0, 0], span = 0;
    for (let i = 0; i <= 8; i++) {
      ankle = add(ball, unit(add([wanted[0] * (1 - i / 8), wanted[1] * (1 - i / 8), wanted[2] * (1 - i / 8)], straight, i / 8)), lc);
      span = Math.hypot(...sub(ankle, hip));
      if (span < (la + lb) * 0.995) break;
    }
    const line = unit(sub(ankle, hip));
    const reach = Math.min(Math.max(span, Math.abs(la - lb) * 1.02 + 1e-5), (la + lb) * 0.998);
    if (span > reach) ankle = add(hip, line, reach);
    // The joint bends in the plane through the leg and the animal's forward direction, tilted outwards on demand.
    const forward = turn(parent, [outward, 0, -knee]);
    const pole = unit(sub(forward, [line[0] * dot(forward, line), line[1] * dot(forward, line), line[2] * dot(forward, line)]));
    const along = (la * la - lb * lb + reach * reach) / (2 * reach), high = Math.sqrt(Math.max(0, la * la - along * along));
    const joint = add(add(hip, line, along), pole, high);
    const side = unit(cross(line, pole)), bindLine = unit(sub(c, a));
    const bindSide = unit(cross(bindLine, [0, 0, -knee]));
    this.world[upper] = aim(hip, sub(b, a), bindSide, sub(joint, hip), side);
    this.world[upper + 1] = aim(joint, sub(c, b), bindSide, sub(ankle, joint), side);
    const end = add(ankle, unit(sub(ball, ankle)), lc);
    this.world[upper + 2] = aim(ankle, sub(d, c), bindSide, sub(end, ankle), side);
    this.world[upper + 3] = frame(end, toe, 0, 0);
  }

  /** Skinning matrices, 12 numbers per bone in row order (what the shader reads). */
  write(out: Float32Array, offset: number): void {
    for (let i = 0; i < this.world.length; i++) {
      const m = this.world[i]!, b = this.bind[i]!, o = offset + i * 12;
      for (let r = 0; r < 3; r++) {
        out[o + r * 4] = m[r]!;
        out[o + r * 4 + 1] = m[3 + r]!;
        out[o + r * 4 + 2] = m[6 + r]!;
        out[o + r * 4 + 3] = m[9 + r]! - m[r]! * b[0] - m[3 + r]! * b[1] - m[6 + r]! * b[2];
      }
    }
  }
}
