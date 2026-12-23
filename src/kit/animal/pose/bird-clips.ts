/** The movements of gulls, pigeons and crows, written as functions of the phase t = 0..1. */
import type { AnimalKind } from '@contracts/ext/animals.ts';
import type { Vec3 } from '@contracts';
import { lerp, smoothstep, TAU } from '@core/math/index.ts';
import { BIRD, BIRD_BONES } from '../rig/bones.ts';
import { frame, Skeleton, vec } from '../rig/skeleton.ts';
import { birdJoints, BIRDS } from '../shape/bird.ts';
import { SPECIES, type BirdClip } from '../species.ts';

interface BirdPose {
  /** Shift of the body in metres. */
  at?: Vec3;
  body?: number;
  roll?: number;
  /** Pitch and forward thrust in metres. */
  neck?: readonly [pitch: number, yaw?: number, thrust?: number];
  head?: readonly [pitch: number, yaw?: number];
  bill?: number;
  /** Pitch and spread (1 = closed). */
  tail?: readonly [pitch: number, spread: number];
  /** Open wings: lift of arm, hand and tip, sweep of the hand and the tip, twist. Missing = folded. */
  wings?: { lift: readonly [number, number, number]; sweep?: readonly [number, number]; twist?: number; open?: number };
  /** Feet [height, forward] left and right; null = tucked into the feathers. */
  feet?: readonly [readonly [number, number], readonly [number, number]] | null;
}

const wave = (t: number, offset = 0): number => Math.sin((t + offset) * TAU);
const bump = (t: number, from: number, to: number): number => {
  const u = (t - from) / (to - from);
  return u <= 0 || u >= 1 ? 0 : 0.5 - 0.5 * Math.cos(u * TAU);
};
const B = BIRD;
const FLAT: readonly [readonly [number, number], readonly [number, number]] = [[0, 0], [0, 0]];

interface Style { size: number; stride: number; upright: number; gull: boolean; beat: number }

/** One wing beat: down strongly with the hand open, up with the hand folded. */
function beat(t: number, strength: number): NonNullable<BirdPose['wings']> {
  const arm = Math.cos(t * TAU), hand = Math.cos((t - 0.13) * TAU), tip = Math.cos((t - 0.24) * TAU), up = Math.max(0, -Math.sin((t - 0.05) * TAU));
  return { lift: [0.14 + 0.62 * strength * arm, 0.36 * strength * hand - 0.3 * up * strength, 0.34 * strength * tip - 0.24 * up * strength], sweep: [-0.32 * up, 0.5 * up], twist: -0.22 * Math.sin(t * TAU) * strength };
}

const CLIPS: Record<BirdClip, (t: number, s: Style) => BirdPose> = {
  stand: (t, s) => ({ body: s.upright + 0.015 * wave(t), at: [0, 0.004 * s.size * wave(t), 0], neck: [-s.upright * 0.5 + 0.03 * wave(t, 0.2)], head: [-s.upright * 0.5], feet: FLAT, tail: [-s.upright * 0.6, 1] }),
  walk: (t, s) => {
    // The head stands still in the air while the body walks on, then jerks forward: twice per cycle.
    const u = (t * 2) % 1, hold = smoothstep(0, 0.3, u) - u, legs = [0, 0.5].map((o) => {
      const p = (t + o) % 1, reach = s.stride * 0.6;
      return p < 0.6 ? ([0, (0.5 - p / 0.6) * reach] as const) : ([0.09 * s.size * Math.sin(((p - 0.6) / 0.4) * Math.PI), (smoothstep(0.6, 1, p) - 0.5) * reach] as const);
    }) as [readonly [number, number], readonly [number, number]];
    return { body: s.upright * 0.8, roll: 0.05 * wave(t), at: [0, 0.008 * s.size * wave(t * 2), 0], neck: [-s.upright * 0.4, 0, hold * s.stride * 0.42], head: [-s.upright * 0.4], feet: legs, tail: [-s.upright * 0.5, 1] };
  },
  peck: (t, s) => {
    const down = smoothstep(0, 0.16, t) * (1 - smoothstep(0.72, 0.95, t)), hit = bump(t, 0.16, 0.36) + bump(t, 0.36, 0.56) + bump(t, 0.56, 0.74);
    return { body: lerp(s.upright, -0.55, down), at: [0, -0.05 * s.size * down, 0], neck: [lerp(-s.upright * 0.5, -1.12, down) - 0.16 * hit], head: [lerp(-s.upright * 0.5, -0.35, down)], bill: 0.18 * hit, feet: FLAT, tail: [0.1 * down, 1.05] };
  },
  // Sitting on the belly, the neck drawn in, feathers puffed up. Also used for swimming.
  rest: (t, s) => ({ body: s.upright * 0.35, at: [0, 0.006 * s.size * wave(t), 0], neck: [0.2, 0, -0.035 * s.size], head: [-0.32 - s.upright * 0.35], feet: null, tail: [-0.1, 1] }),
  preen: (t, s) => {
    const nibble = wave(t * 5) * 0.06;
    return { body: s.upright, neck: [-0.35, 0.95 + 0.15 * wave(t)], head: [-0.45 + nibble, 1.25 + nibble], bill: 0.08 + nibble, feet: FLAT, tail: [-0.1, 1], roll: 0.04 * wave(t) };
  },
  // The long laughing call: head low, then thrown back.
  call: (t, s) => {
    const up = bump(t, 0, 0.9);
    return { body: s.upright * 0.6 - 0.05 * up, neck: [0.1 + 0.22 * up, 0, 0.02 * s.size], head: [0.05 + 0.3 * up], bill: 0.12 + 0.42 * bump(t * 2 % 1, 0, 0.8), feet: FLAT, tail: [-0.05, 1.05] };
  },
  flap: (t, s) => ({ at: [0, -0.07 * s.size * Math.cos(t * TAU), 0], neck: [-0.62, 0, 0.02 * s.size], head: [0.5], wings: beat(t, s.beat), feet: null, tail: [0.03 * wave(t), 1.15] }),
  glide: (t, s) => ({
    neck: [-0.6 + 0.02 * wave(t)], head: [0.45], feet: null, tail: [0.02 * wave(t, 0.3), 1.25],
    wings: { lift: [s.gull ? 0.2 : 0.26, (s.gull ? -0.16 : -0.05) + 0.02 * wave(t * 2), (s.gull ? -0.1 : 0) + 0.03 * wave(t * 3, 0.2)], sweep: [s.gull ? -0.06 : 0, s.gull ? 0.14 : 0.1] },
  }),
  // Landing and hovering: body steep, tail spread, deep fast beats.
  brake: (t, s) => ({ body: 0.75, at: [0, -0.05 * s.size * Math.cos(t * TAU), 0], neck: [-0.75], head: [-0.05], wings: { ...beat(t, s.beat * 1.15), twist: 0.35 - 0.25 * wave(t) }, feet: [[-0.03 * s.size, 0.12 * s.size], [-0.03 * s.size, 0.1 * s.size]], tail: [0.35, 1.9] }),
  squabble: (t, s) => ({ body: 0.3 + 0.1 * wave(t), at: [0, 0.06 * s.size * Math.abs(wave(t)), 0], neck: [-0.4 - 0.2 * wave(t * 2)], head: [-0.2 + 0.2 * wave(t * 2)], bill: 0.3 + 0.2 * wave(t * 2), wings: { ...beat(t, s.beat * 0.55), lift: [0.75 + 0.4 * wave(t), 0.1 + 0.2 * wave(t, -0.1), 0.15 * wave(t, -0.2)], open: 0.8 }, feet: FLAT, tail: [0.2, 1.6] }),
};

export class BirdPoser {
  readonly skeleton: Skeleton;
  readonly #style: Style;
  readonly #floor: number;

  constructor(kind: AnimalKind) {
    const m = BIRDS[kind];
    if (!m) throw new Error(`"${kind}" does not fly`);
    this.skeleton = new Skeleton(BIRD_BONES, birdJoints(m));
    const widest = m.trunk[4]!;
    this.#floor = widest[1]! - widest[4]!;
    this.#style = { size: widest[1]! * 2, stride: SPECIES[kind].stride.walk!, upright: kind === 'pigeon' ? 0.42 : kind === 'crow' ? 0.36 : 0.2, gull: kind === 'gull', beat: kind === 'pigeon' ? 1.2 : 0.9 };
  }

  pose(clip: BirdClip, t: number): void {
    const s = this.skeleton, p = CLIPS[clip](t, this.#style), open = p.wings ? (p.wings.open ?? 1) : 0.001, shut = p.wings ? 0.001 : 1;
    // Flying birds turn around their centre of mass, standing ones keep their feet where they are.
    const at = p.at ?? [0, 0, 0], tucked = p.feet === null, settled = tucked && !p.wings;
    s.set(B.body, p.body ?? 0, 0, p.roll ?? 0, settled ? [at[0], at[1] - this.#floor * 0.94, at[2]] : at);
    const neck = p.neck ?? [0];
    s.set(B.neck, neck[0], neck[1] ?? 0, 0, [0, 0, -(neck[2] ?? 0)]);
    s.set(B.head, p.head?.[0] ?? 0, p.head?.[1] ?? 0);
    s.set(B.bill, -(p.bill ?? 0));
    s.set(B.tail, p.tail?.[0] ?? 0, 0, 0, [0, 0, 0], [p.tail?.[1] ?? 1, 1, 1]);
    for (const side of [-1, 1] as const) {
      const w = side < 0 ? B['wing.l.1'] : B['wing.r.1'], q = p.wings;
      s.set(w, q?.twist ?? 0, 0, (q?.lift[0] ?? 0) * side, [0, 0, 0], [open, open, open]);
      s.set(w + 1, (q?.twist ?? 0) * 0.4, -(q?.sweep?.[0] ?? 0) * side, (q?.lift[1] ?? 0) * side);
      s.set(w + 2, (q?.twist ?? 0) * 0.4, -(q?.sweep?.[1] ?? 0) * side, (q?.lift[2] ?? 0) * side);
      s.set(side < 0 ? B['folded.l'] : B['folded.r'], 0, 0, 0, [0, 0, 0], [shut, shut, shut]);
      this.#leg(side, p.feet, settled);
    }
  }

  /** A bird leg is one straight bone that is as long as it has to be; the bend hides in the feathers. */
  #leg(side: -1 | 1, feet: BirdPose['feet'], settled: boolean): void {
    const s = this.skeleton, leg = side < 0 ? B['leg.l'] : B['leg.r'];
    if (!feet) {
      // Flying: stretched under the tail. Resting: gone.
      const size = settled ? 0.001 : 0.65;
      s.set(leg, -1.45, 0, 0, [0, settled ? 0.02 : -0.004, 0.02], [size, size, size]);
      s.set(leg + 1, -0.9);
      return;
    }
    s.set(leg);
    const hip = s.at(leg), rest = s.bind[leg + 1]!, own = feet[side < 0 ? 0 : 1], foot: Vec3 = [rest[0], rest[1] + own[0], rest[2] - own[1]];
    const line = vec.sub(foot, hip), length = Math.hypot(...line), base = s.bind[leg]![1] - rest[1];
    const m = frame(hip, Math.atan2(-line[2], -line[1]), 0, Math.atan2(line[0], -line[1]) - Math.atan2(rest[0] - s.bind[leg]![0], base), 1, length / base, 1);
    s.world[leg] = m;
    s.world[leg + 1] = frame(foot, own[0] > 0 ? -0.5 : own[0] < 0 ? -0.6 : 0, 0, 0);
  }
}

export function poseBird(body: BirdPoser, clip: BirdClip, t: number): void {
  body.pose(clip, t);
}
