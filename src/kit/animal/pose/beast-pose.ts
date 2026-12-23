import type { AnimalKind } from '@contracts/ext/animals.ts';
import type { Vec3 } from '@contracts';
import { multiply, point } from '../../model/matrix.ts';
import { BEAST, BEAST_BONES } from '../rig/bones.ts';
import { Skeleton } from '../rig/skeleton.ts';
import { beastJoints, beastMesh, BEASTS } from '../shape/beast.ts';
import type { AnimalMesh } from '../shape/weave.ts';

export type Turn = readonly [pitch: number, yaw?: number, roll?: number];

/** A leg either reaches for a place on the ground or is bent joint by joint. */
export type LegPose =
  | { to: Vec3; lean?: number; toe?: number; out?: number }
  /** Straight below the shoulder or hip; `ahead` metres in front of it. */
  | { under: number; lean?: number; toe?: number; out?: number }
  | { bend: readonly [upper: number, lower: number, pastern: number, toes: number]; splay?: number };

export interface BeastPose {
  /** Shift of the hips from where they are while standing. */
  at?: Vec3;
  hips?: Turn;
  spine?: Turn;
  loin?: Turn;
  chest?: Turn;
  neck?: Turn;
  head?: Turn;
  /** Mouth, radians. */
  jaw?: number;
  /** Four joints. Positive pitch hangs down, positive yaw swings to the left. */
  tail?: ReadonlyArray<readonly [pitch: number, yaw?: number]>;
  /** fl, fr, hl, hr; missing = as standing. */
  legs?: readonly [LegPose?, LegPose?, LegPose?, LegPose?];
  /** Swells the ribs, 0..1. */
  breath?: number;
  /** The trunk (without the paws) is lowered until it touches the ground. */
  rest?: boolean;
  /** Pitches the hips until the shoulders are this share of their standing height. Together with `rest`: sitting. */
  shoulders?: number;
  /** Share by which the back gets shorter: a cat that sits or curls up is a ball. */
  squeeze?: number;
  /** The chest keeps its place and the hips move. */
  steady?: boolean;
}

const B = BEAST;
const ARMS = [B['arm.l'], B['arm.r'], B['thigh.l'], B['thigh.r']] as const;

/** One animal body that takes poses; `write` gives the matrices of the shader. */
export class BeastPoser {
  readonly skeleton: Skeleton;
  /** Height of the hip joint: the unit for steps and lifts. */
  readonly leg: number;
  readonly balls: readonly Vec3[];
  readonly #shell: AnimalMesh;
  readonly #torso: number;
  /** Half the thickness of the tail. */
  readonly #thick: number;

  constructor(kind: AnimalKind) {
    const measures = BEASTS[kind];
    if (!measures) throw new Error(`"${kind}" does not walk on four legs`);
    this.skeleton = new Skeleton(BEAST_BONES, beastJoints(measures));
    this.leg = this.skeleton.bind[B['thigh.l']]![1];
    this.balls = ARMS.map((u) => this.skeleton.bind[u + 3]!);
    this.#shell = beastMesh(measures, 1);
    const body = this.#shell.patches[0]!;
    this.#torso = (body.rows + 1) * (body.cols + 1);
    this.#thick = measures.tail[2]![2]! * 0.95;
  }

  pose(p: BeastPose): void {
    const at = p.at ?? [0, 0, 0];
    let pitch = p.hips?.[0] ?? 0, shift = at;
    if (p.shoulders !== undefined) {
      const goal = this.skeleton.bind[B['arm.l']]![1] * p.shoulders;
      let low = -0.4, high = 1.5;
      for (let i = 0; i < 9; i++) {
        pitch = (low + high) / 2;
        shift = this.#place(p, at, pitch);
        if (this.skeleton.world[B.chest]![10]! + this.#drop(B['arm.l'], B.chest) > goal) high = pitch;
        else low = pitch;
      }
    } else shift = this.#place(p, at, pitch);
    this.#trunk(p, shift, pitch);
    this.#legs(p);
  }

  /** Lowest point of the trunk, head and tail in the current pose. */
  lowest(withHead = true): number {
    const s = this.#shell, m = this.skeleton.world, bind = this.skeleton.bind;
    let low = Infinity;
    for (let i = 0; i < this.#torso; i++) {
      const b0 = s.skin[i * 4]!, b1 = s.skin[i * 4 + 1]!, w = s.skin[i * 4 + 2]!;
      if (!withHead && b1 >= B.head) continue;
      let y = 0;
      for (const [b, k] of [[b0, 1 - w], [b1, w]] as const) {
        const o = bind[b]!, q = m[b]!;
        y += k * (q[1]! * (s.positions[i * 3]! - o[0]) + q[4]! * (s.positions[i * 3 + 1]! - o[1]) + q[7]! * (s.positions[i * 3 + 2]! - o[2]) + q[10]!);
      }
      low = Math.min(low, y);
    }
    return low;
  }

  /** How far a joint lies above (axis 1) or behind (axis 2) the origin of its parent. */
  #drop(joint: number, parent: number, axis: 1 | 2 = 1): number {
    const m = this.skeleton.world[parent]!, a = this.skeleton.bind[joint]!, b = this.skeleton.bind[parent]!;
    return m[axis]! * (a[0] - b[0]) + m[3 + axis]! * (a[1] - b[1]) + m[6 + axis]! * (a[2] - b[2]);
  }

  /** Applies the trunk and returns the hip shift that lets it rest or keeps the chest where it was. */
  #place(p: BeastPose, at: Vec3, pitch: number): Vec3 {
    this.#trunk(p, at, pitch);
    let shift = at;
    if (p.rest) shift = [at[0], at[1] - this.lowest() + 0.002, at[2]];
    if (p.steady) {
      const now = this.skeleton.at(B.chest), was = this.skeleton.bind[B.chest]!;
      shift = [at[0] + was[0] - now[0], shift[1] + (p.rest ? 0 : was[1] - now[1]), at[2] + was[2] - now[2]];
    }
    if (shift !== at) this.#trunk(p, shift, pitch);
    return shift;
  }

  #trunk(p: BeastPose, at: Vec3, pitch: number): void {
    const s = this.skeleton, swell = 1 + 0.028 * (p.breath ?? 0);
    s.set(B.hips, pitch, p.hips?.[1], p.hips?.[2], at);
    const short = (bone: number): Vec3 => [0, 0, -(p.squeeze ?? 0) * (s.bind[bone]![2] - s.bind[bone - 1]![2])];
    s.set(B.spine, ...full(p.spine), short(B.spine));
    s.set(B.loin, ...full(p.loin), short(B.loin), [swell, swell, 1]);
    s.set(B.chest, ...full(p.chest), short(B.chest), [1 / swell, 1 / swell, 1]);
    s.set(B.neck, ...full(p.neck), short(B.neck));
    s.set(B.head, ...full(p.head));
    s.set(B.jaw, -(p.jaw ?? 0));
    this.#tail(p.tail);
  }

  /** Every joint of the tail bends up again as soon as its end would sink into the ground. */
  #tail(tail: BeastPose['tail']): void {
    const s = this.skeleton, floats = s.bind[B['tail.1']]![1] < 0.05;
    for (let i = 0; i < 4; i++) {
      const bone = B['tail.1'] + i, base = s.bind[bone]!, end = i < 3 ? s.bind[bone + 1]! : vecEnd(base, s.bind[bone - 1]!), yaw = tail?.[i]?.[1] ?? 0;
      let pitch = tail?.[i]?.[0] ?? 0;
      for (let n = 0; n < 24; n++) {
        s.set(bone, pitch, yaw);
        if (floats || point(s.world[bone]!, end[0] - base[0], end[1] - base[1], end[2] - base[2])[1] >= this.#thick) break;
        pitch -= 0.09;
      }
    }
  }

  #legs(p: BeastPose): void {
    const s = this.skeleton;
    ARMS.forEach((upper, i) => {
      const leg = p.legs?.[i] ?? { to: this.balls[i]! }, side = i % 2 ? 1 : -1;
      if (!('bend' in leg)) {
        const stand = this.balls[i]!, to: Vec3 = 'to' in leg ? leg.to : [stand[0], stand[1], s.world[s.parents[upper]!]![11]! + this.#drop(upper, s.parents[upper]!, 2) - leg.under];
        s.reach(upper, to, leg.lean ?? 0, leg.toe ?? 0, i < 2 ? -1 : 1, (leg.out ?? 0) * side);
        return;
      }
      s.set(upper, leg.bend[0], 0, (leg.splay ?? 0) * side);
      for (let j = 1; j < 4; j++) s.set(upper + j, leg.bend[j]);
    });
  }

  /** Moves the whole posed animal, for clips that need another origin. */
  shift(by: Vec3): void {
    const m = Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, ...by);
    this.skeleton.world.forEach((w, i) => (this.skeleton.world[i] = multiply(m, w)));
  }
}

/** The last joint is as long as the one before it. */
const vecEnd = (a: Vec3, before: Vec3): Vec3 => [a[0] * 2 - before[0], a[1] * 2 - before[1], a[2] * 2 - before[2]];

function full(t?: Turn): [number, number, number] {
  return [t?.[0] ?? 0, t?.[1] ?? 0, t?.[2] ?? 0];
}
