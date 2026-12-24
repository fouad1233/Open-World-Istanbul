/** A person and an animal without a game around them: for tests and for the viewer. */
import type { Vec3 } from '@contracts';
import { bakeMotion } from '@kit/animal/bake.ts';
import { toHalf } from '@kit/animal/half.ts';
import type { Posture } from '@kit/animal/live/feel.ts';
import { LiveBeast } from '@kit/animal/live/live-beast.ts';
import { rowsPerSpecies, SPECIES } from '@kit/animal/index.ts';
import { boneCount } from '@kit/animal/rig/bones.ts';
import { Animator, B, ClipLibrary, GRIP, solveSkeleton, type Rig } from '@kit/person/motion/index.ts';
import { SeededRng } from '@core';
import { Creature } from '../life/creature.ts';
import { Session, type Floor } from '../touch/session.ts';
import type { Reach } from '../touch/stroker.ts';

const motions = new Map<string, Uint16Array>();
/** The motion texture with the rows of one species filled in. */
export function motionOf(kind: 'cat' | 'dog'): Uint16Array {
  let m = motions.get(kind);
  if (!m) {
    const rows = rowsPerSpecies('beast') * boneCount.beast * 12, baked = bakeMotion('beast', SPECIES[kind].row);
    m = new Uint16Array(rows * 4);
    for (let i = 0; i < baked.length; i++) m[SPECIES[kind].row * rows + i] = toHalf(baked[i]!);
    motions.set(kind, m);
  }
  return m;
}

export interface Setup {
  kind: 'cat' | 'dog';
  scale?: number;
  seed?: number;
  trust?: number;
  clip?: 'stand' | 'sit' | 'lie' | 'sleep';
  /** Direction of the animal, radians. */
  yaw?: number;
  /** Person seen from the animal. */
  from?: { x: number; z: number };
  /** Height of the ground. */
  ground?: (x: number, z: number) => number;
  perch?: number;
  only?: string;
  /** Taken as soon as the gestures begin. */
  posture?: Posture;
  /** World metres per metre of the rig. */
  size?: number;
}

export class Rehearsal {
  readonly creature: Creature;
  readonly session: Session;
  readonly animator: Animator;
  readonly rig: Rig;
  readonly size: number;
  readonly ground: (x: number, z: number) => number;
  #posture: Posture | null;
  readonly #positions = new Float64Array(26 * 3);
  readonly #rotations = new Float64Array(26 * 4);

  constructor(rig: Rig, library: ClipLibrary, o: Setup) {
    this.rig = rig;
    this.size = o.size ?? 1;
    const ground = (this.ground = o.ground ?? ((): number => 0)), from = o.from ?? { x: 1.4, z: 0.4 };
    // The size of a creature is drawn from its seed: the nearest one is taken.
    let best = new Creature(o.kind, { x: 0, y: 0, z: 0 }, o.seed ?? 1);
    if (o.scale !== undefined) for (let i = 0; i < 200; i++) {
      const c = new Creature(o.kind, { x: 0, y: 0, z: 0 }, i);
      if (Math.abs(c.scale - o.scale) < Math.abs(best.scale - o.scale)) best = c;
    }
    const c = (this.creature = best);
    Object.assign(c, { trust: o.trust ?? 0.3 });
    c.yaw = o.yaw ?? 0;
    c.play(o.clip ?? 'stand', 0);
    c.advance(0.02);
    const reach = c.radius, s = Math.sin(c.yaw), k = Math.cos(c.yaw), front = ground(-s * reach, -k * reach), back = ground(s * reach, k * reach);
    c.position.y = o.perch ?? (front + back) / 2;
    c.pitch = o.perch === undefined ? Math.atan2(front - back, reach * 2) : 0;
    if (o.perch !== undefined) c.perch = o.perch;
    const floor: Floor = { ground, free: () => true }, person = { x: from.x, y: ground(from.x, from.z), z: from.z, yaw: Math.atan2(from.x, from.z) };
    this.session = new Session(c, new LiveBeast(o.kind, motionOf(o.kind)), person, floor, new SeededRng(o.seed ?? 1), { still: o.clip === 'sleep' });
    this.session.only = o.only ?? null;
    this.#posture = o.posture ?? null;
    this.animator = new Animator(library, rig);
  }

  step(dt: number): void {
    const { session: s, animator: a, creature: c, size } = this;
    c.advance(dt);
    s.update(dt);
    if (s.phase === 'love' && this.#posture) {
      s.become(this.#posture, 0.3);
      this.#posture = null;
    }
    if (s.clip === 'walk') {
      a.release(0.15);
      a.stride.speed = 1.25;
    } else if (s.clip === 'idle') {
      a.stride.speed = 0;
      a.release(0.5);
    } else a.play(s.clip, { fade: 0.6 });
    a.update(dt);
    const p = s.person, cy = Math.cos(p.yaw) * size, sy = Math.sin(p.yaw) * size;
    s.stroker.apply(a.pose, this.rig, { dt, scale: size, lift: 0, ground: (x, z) => (this.ground(p.x + x * cy + z * sy, p.z + z * cy - x * sy) - p.y) / size });
  }

  /** World place of a point of a hand: along the fingers, towards the palm, towards the thumb; the middle of the palm by default. */
  hand(side: 'l' | 'r', along: number = GRIP.along, palm: number = GRIP.palm, thumb: number = GRIP.thumb, finger = false): Vec3 {
    const P = this.#positions, W = this.#rotations, k = this.rig.scale, s = side === 'l' ? 1 : -1, bone = side === 'l' ? (finger ? B['fingers.l'] : B['hand.l']) : finger ? B['fingers.r'] : B['hand.r'];
    solveSkeleton(this.animator.pose, this.rig, P, W);
    const [x, y, z] = [s * palm * k, -along * k, -thumb * k], [qx, qy, qz, qw] = [W[bone * 4]!, W[bone * 4 + 1]!, W[bone * 4 + 2]!, W[bone * 4 + 3]!];
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return this.world([P[bone * 3]! + x + qw * tx + qy * tz - qz * ty, P[bone * 3 + 1]! + y + qw * ty + qz * tx - qx * tz, P[bone * 3 + 2]! + z + qw * tz + qx * ty - qy * tx]);
  }

  world([x, y, z]: Vec3): Vec3 {
    const p = this.session.person, c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = this.size;
    return [p.x + (x * c + z * s) * k, p.y + y * k, p.z + (z * c - x * s) * k];
  }

  get reach(): Reach {
    return this.session.stroker.right;
  }
}
