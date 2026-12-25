/** The movements of cats, dogs, horses and dolphins, written as functions of the phase t = 0..1. */
import type { AnimalKind } from '@contracts/ext/animals.ts';
import type { Vec3 } from '@contracts';
import { lerp, smoothstep, TAU } from '@core/math/index.ts';
import { SPECIES, type BeastClip } from '../species.ts';
import type { BeastPose, BeastPoser, LegPose } from './beast-pose.ts';

export type Tail = NonNullable<BeastPose['tail']>;
export interface Style {
  kind: AnimalKind;
  /** Height of the hip joint; steps and lifts are written in this unit. */
  leg: number;
  balls: readonly Vec3[];
  low: Tail;
  high: Tail;
}
type Clip = (t: number, s: Style) => BeastPose;

export const wave = (t: number, offset = 0): number => Math.sin((t + offset) * TAU);
/** 0 → 1 → 0 with soft ends. */
const bump = (t: number, from: number, to: number): number => {
  const u = (t - from) / (to - from);
  return u <= 0 || u >= 1 ? 0 : 0.5 - 0.5 * Math.cos(u * TAU);
};
export const mixTail = (a: Tail, b: Tail, k: number): Tail => a.map((j, i) => [lerp(j[0], b[i]![0], k), lerp(j[1] ?? 0, b[i]![1] ?? 0, k)] as const);
const swish = (tail: Tail, t: number, amount: number): Tail => tail.map((j, i) => [j[0], (j[1] ?? 0) + amount * wave(t, -i * 0.13)] as const);

/**
 * One leg of a gait. During `duty` of the cycle the paw stands still on the ground while the body passes over it with
 * `stride` metres per cycle; then it swings forward.
 */
export function step(ball: Vec3, phase: number, duty: number, stride: number, lift: number, bend: number): LegPose & { to: Vec3 } {
  const p = phase - Math.floor(phase), reach = stride * duty;
  if (p < duty) {
    const u = p / duty, end = smoothstep(0.72, 1, u);
    return { to: [ball[0], ball[1] + end * lift * 0.12, ball[2] + (u - 0.5) * reach], lean: lerp(-0.18, 0.28, u) * bend, toe: -end * 0.7 * bend };
  }
  const u = (p - duty) / (1 - duty), glide = u * u * (3 - 2 * u), fold = Math.sin(Math.PI * Math.min(1, u * 1.12) ** 0.8);
  return {
    to: [ball[0], ball[1] + lift * (0.12 * (1 - u) ** 2 + Math.sin(Math.PI * u ** 0.85)), ball[2] + (0.5 - glide) * reach],
    lean: lerp(0.28, -0.18, u) * bend + fold * 0.75 * bend, toe: (-0.7 * (1 - u) ** 2 - 0.5 * fold + 0.18 * bump(u, 0.6, 1.4)) * bend,
  };
}

function gait(offsets: readonly number[], duty: number, lift: number, bend: number, clip: 'walk' | 'trot' | 'run') {
  return (t: number, s: Style): BeastPose['legs'] => {
    const stride = SPECIES[s.kind].stride[clip]!;
    return offsets.map((o, i) => step(s.balls[i]!, t + o, duty, stride, lift * s.leg, bend)) as unknown as BeastPose['legs'];
  };
}
// Order: front left, front right, hind left, hind right. Walk = four beats, trot = diagonal pairs, run = gathered gallop.
const walkLegs = gait([0.25, 0.75, 0, 0.5], 0.64, 0.17, 1, 'walk');
const trotLegs = gait([0.5, 0, 0, 0.5], 0.44, 0.27, 1.1, 'trot');
const runLegs = gait([0.42, 0.56, 0, 0.1], 0.23, 0.42, 1.25, 'run');

const cat = (s: Style): boolean => s.kind === 'cat';
const horse = (s: Style): boolean => s.kind === 'horse';

/** Haunches under the body, front legs straight: the start of everything that is done sitting. */
export function sitting(t: number, s: Style): BeastPose {
  const k = s.leg, [, , hl, hr] = s.balls as [Vec3, Vec3, Vec3, Vec3], c = cat(s);
  return {
    rest: true, shoulders: c ? 1.13 : 0.99, squeeze: c ? 0.2 : 0.1, breath: wave(t * 2),
    spine: [c ? -0.2 : -0.02], loin: [c ? -0.34 : -0.1], chest: [c ? -0.36 : -0.14], neck: [c ? 0.22 : 0], head: [c ? -0.42 : -0.4],
    legs: [
      { under: -0.06 * k, lean: -0.08 }, { under: -0.06 * k, lean: -0.08 },
      { to: [hl[0] * 1.3, hl[1], hl[2] - k * 0.3], lean: 1.12, out: 0.4 }, { to: [hr[0] * 1.3, hr[1], hr[2] - k * 0.3], lean: 1.12, out: 0.4 },
    ],
    // The cat lays its tail around the paws, the dog on the ground behind.
    tail: c ? [[1.2, 1.0], [0.1, 1.0], [0, 0.8], [0, 0.6 + 0.14 * wave(t)]] : [[1.02, 0.15], [-0.1, 0.25 * wave(t * 2)], [-0.15, 0.2], [-0.1, 0.1]],
  };
}

/** On the belly with the front paws ahead (dog) or folded under the chest (cat: the famous loaf). */
export function lying(t: number, s: Style): BeastPose {
  const k = s.leg, [fl, fr, hl, hr] = s.balls as [Vec3, Vec3, Vec3, Vec3];
  const c = cat(s);
  return {
    rest: true, squeeze: c ? 0.16 : 0, breath: wave(t * 2), hips: [c ? 0.02 : 0.03, 0, c ? 0 : 0.14], spine: [c ? -0.05 : 0], loin: [0.04], chest: [c ? 0.12 : 0.1, 0, c ? 0 : -0.1],
    neck: [c ? 0.14 : 0.28], head: [c ? -0.14 : -0.2 + 0.03 * wave(t)],
    legs: [
      { to: [fl[0] * (c ? 0.55 : 1.05), fl[1] * 0.9, fl[2] + k * (c ? 0.18 : -0.42)], lean: 1.42, out: 0.2 },
      { to: [fr[0] * (c ? 0.55 : 0.85), fr[1] * 0.9, fr[2] + k * (c ? 0.18 : -0.36)], lean: 1.42, out: 0.2 },
      { to: [hl[0] * 1.4, hl[1] * 0.95, hl[2] - k * 0.3], lean: 1.25, out: 0.55 }, { to: [hr[0] * 1.4, hr[1] * 0.95, hr[2] - k * 0.3], lean: 1.25, out: 0.55 },
    ],
    tail: c ? [[0.42, 0.7], [0.12, 0.8], [0.02, 0.8], [0, 0.7 + 0.15 * wave(t)]] : [[0.55, 0.35], [0.1, 0.35], [0, 0.3], [-0.05, 0.2]],
  };
}

const CLIPS: Record<BeastClip, Clip> = {
  stand: (t, s) => ({
    breath: wave(t), at: [0, -0.01 * s.leg * (1 + wave(t, 0.1)), 0], neck: [(cat(s) ? -0.04 : horse(s) ? -0.1 : 0) + 0.015 * wave(t, 0.2)], head: [0.02 * wave(t, 0.4)],
    tail: swish(s.low, t, horse(s) ? 0.22 : 0.16),
  }),
  walk: (t, s) => {
    const k = s.leg;
    return {
      at: [0.012 * k * wave(t, 0.1), -0.035 * k + 0.014 * k * wave(t * 2, 0.1), 0], hips: [0.012 * wave(t * 2), 0.05 * wave(t, 0.05), 0.045 * wave(t, 0.1)], spine: [0, -0.045 * wave(t, 0.05)], loin: [0, -0.035 * wave(t, 0.05)],
      chest: [0.02 * wave(t * 2, 0.3), -0.015 * wave(t, 0.05), -0.04 * wave(t, 0.1)], neck: [(cat(s) ? -0.2 : horse(s) ? -0.18 : -0.12) + 0.035 * wave(t * 2, 0.35)], head: [(cat(s) ? 0.14 : 0.08) - 0.03 * wave(t * 2, 0.35)],
      legs: walkLegs(t, s), tail: swish(cat(s) ? mixTail(s.low, s.high, 0.45) : mixTail(s.low, s.high, 0.8), t, 0.12),
    };
  },
  trot: (t, s) => {
    const k = s.leg;
    return {
      at: [0, -0.05 * k + 0.045 * k * wave(t * 2, 0.02), 0], hips: [0.02 * wave(t * 2, 0.2), 0.03 * wave(t)], loin: [0, -0.03 * wave(t)], neck: [-0.16 + 0.03 * wave(t * 2, 0.2)], head: [0.1 - 0.03 * wave(t * 2, 0.2)],
      legs: trotLegs(t, s), tail: swish(mixTail(s.low, s.high, cat(s) ? 0.3 : 0.9), t, 0.1), jaw: s.kind === 'dog' ? 0.22 : 0,
    };
  },
  run: (t, s) => {
    // The back opens while the hind legs push and folds while they come forward.
    const k = s.leg, fold = -Math.cos((t + 0.02) * TAU), size = horse(s) ? 0.35 : 1;
    return {
      at: [0, -0.06 * k + 0.07 * k * wave(t, -0.32), 0], hips: [(0.02 + 0.2 * fold) * size + 0.05 * wave(t, 0.4)], spine: [-0.14 * fold * size], loin: [-0.14 * fold * size], chest: [-0.08 * fold * size],
      neck: [-0.3 + 0.14 * wave(t, 0.1)], head: [0.22 - 0.1 * wave(t, 0.1)], legs: runLegs(t, s),
      tail: horse(s) ? [[0.35], [0.05 + 0.1 * wave(t)], [0.1], [0.1]] : [[0.15 + 0.2 * wave(t)], [-0.12 + 0.15 * wave(t, -0.15)], [-0.12], [-0.1]], jaw: s.kind === 'dog' ? 0.3 : 0,
    };
  },
  sit: (t, s) => sitting(t, s),
  lie: (t, s) => lying(t, s),
  side: (t, s) => ({
    rest: true, breath: wave(t) * 1.6, hips: [0.04, 0, 1.45], spine: [-0.08], loin: [-0.08], chest: [-0.05, 0, 0.05], neck: [-0.02, -0.1, 0.05], head: [-0.05, -0.02, 0],
    legs: [{ bend: [0.1, 0.35, -0.45, -0.2], splay: -0.12 }, { bend: [0.3, 0.2, -0.35, -0.2], splay: 0.02 }, { bend: [0.28, -0.2, 0.15, -0.1], splay: -0.12 }, { bend: [0.5, -0.4, 0.25, -0.1], splay: 0.02 }],
    tail: [[0.25, 0.05], [0.12, 0.05], [0.1, 0], [0.1, 0]],
  }),
  // On the flank, the back bent like a crescent until the nose meets the hind paws and the tail closes the ring.
  sleep: (t, s) => ({
    rest: true, squeeze: 0.14, breath: wave(t) * 1.5, hips: [-0.35, 0, 1.12], spine: [-0.72, 0, 0.05], loin: [-0.8, 0, 0.05], chest: [-0.8, 0, 0.03], neck: [-0.85, -0.05, -0.12], head: [-0.55, -0.1, -0.25],
    legs: [{ bend: [-0.75, 2.1, -1.1, -0.3], splay: -0.1 }, { bend: [-0.6, 2, -1.0, -0.3], splay: 0 }, { bend: [1.2, -1.45, 0.65, -0.2], splay: -0.1 }, { bend: [1.35, -1.5, 0.6, -0.2], splay: 0 }],
    tail: cat(s) ? [[0.75, 0.05], [0.85], [0.8], [0.7]] : [[0.75, 0.05], [0.7], [0.65], [0.5]],
  }),
  // Sitting, one front paw at the mouth.
  groom: (t, s) => {
    const p = sitting(0, s), lick = wave(t * 2), k = s.leg, fr = s.balls[1]!;
    return {
      ...p, neck: [-0.62 + 0.05 * lick, -0.12, 0], head: [-0.72 + 0.12 * lick, -0.12, 0.1], jaw: 0.16 + 0.1 * lick,
      legs: [p.legs![0], { to: [fr[0] * 0.5, k * (1.0 + 0.04 * lick), fr[2] - k * 0.3], lean: -2.2, toe: -0.7 + 0.15 * lick }, p.legs![2], p.legs![3]],
    };
  },
  // A hind paw behind the ear.
  scratch: (t, s) => {
    const p = sitting(0, s), k = s.leg, hr = s.balls[3]!, beat = wave(t);
    return {
      ...p, hips: [0, 0, -0.12], spine: [-0.1, -0.12, 0.05], loin: [-0.2, -0.22], chest: [-0.25, -0.2], neck: [-0.15, -0.45, 0.35], head: [-0.35, -0.35, 0.35],
      legs: [p.legs![0], p.legs![1], p.legs![2], { to: [hr[0] * 1.9, k * (1.02 + 0.09 * beat), hr[2] - k * (1.12 - 0.06 * beat)], lean: -1.3, toe: -1.0, out: 1.6 }],
    };
  },
  // Front down, hind up, a yawn at the deepest point; then the weight rolls forward over the front paws.
  stretch: (t, s) => {
    const k = s.leg, a = smoothstep(0.04, 0.24, t) * (1 - smoothstep(0.5, 0.68, t)), b = bump(t, 0.6, 0.98), balls = s.balls as readonly [Vec3, Vec3, Vec3, Vec3];
    return {
      at: [0, k * (0.03 * a - 0.02 * b), k * (0.2 * a - 0.16 * b)], hips: [-0.5 * a + 0.05 * b], spine: [0.03 * a - 0.1 * b], loin: [0.12 * a - 0.12 * b], chest: [0.14 * a - 0.06 * b],
      neck: [0.42 * a + 0.2 * b], head: [0.12 * a + 0.15 * b], jaw: bump(t, 0.2, 0.5) * 0.75,
      legs: [
        { to: [balls[0][0], balls[0][1], balls[0][2] - k * 0.42 * a + k * 0.02 * b], lean: 1.0 * a }, { to: [balls[1][0], balls[1][1], balls[1][2] - k * 0.46 * a], lean: 1.0 * a },
        { to: [balls[2][0], balls[2][1], balls[2][2] + k * 0.12 * b], lean: 0.12 * a - 0.2 * b }, { to: [balls[3][0], balls[3][1], balls[3][2] + k * 0.5 * b], lean: 0.12 * a + 0.55 * b, toe: -0.8 * b },
      ],
      tail: mixTail(s.low, s.high, Math.max(a, b * 0.4)),
    };
  },
  eat: (t, s) => {
    const k = s.leg, c = cat(s), chew = wave(t * 3), balls = s.balls as readonly [Vec3, Vec3, Vec3, Vec3];
    return {
      at: [0, -k * (c ? 0.16 : 0.05), 0], hips: [c ? -0.12 : -0.1], loin: [-0.05], chest: [c ? -0.25 : horse(s) ? -0.42 : -0.22], neck: [horse(s) ? -1.45 : c ? -0.72 : -1.0 + 0.03 * chew], head: [horse(s) ? -0.1 : c ? -0.28 + 0.05 * chew : -0.12 + 0.05 * chew], jaw: 0.1 + 0.09 * chew,
      legs: c ? [{ to: balls[0], lean: 0.3 }, { to: balls[1], lean: 0.3 }, { to: [balls[2][0], balls[2][1], balls[2][2] - k * 0.12], lean: 0.35 }, { to: [balls[3][0], balls[3][1], balls[3][2] - k * 0.12], lean: 0.35 }] : undefined,
      tail: swish(s.low, t, 0.1),
    } as BeastPose;
  },
  bark: (t, s) => {
    const open = bump(t, 0, 0.42), back = bump(t, 0.02, 0.5), k = s.leg;
    return {
      at: [0, -0.04 * k * back, 0.06 * k * back], hips: [0.05 * back], chest: [0.05 + 0.04 * back], neck: [0.12 + 0.12 * open], head: [0.05 + 0.14 * open], jaw: 0.08 + 0.42 * open,
      tail: swish(mixTail(s.low, s.high, 0.85), t, 0.1),
    };
  },
  // Back up against the hand, tail like a flag, eyes closed.
  petted: (t, s) => {
    const k = s.leg, up = 0.5 + 0.5 * wave(t), c = cat(s);
    return {
      at: [0.02 * k * wave(t, 0.2), 0.04 * k * up, 0], hips: [c ? 0.12 * up : 0, 0.06 * wave(t)], spine: [c ? -0.12 * up : 0], loin: [c ? -0.1 * up : 0, 0.05 * wave(t)], chest: [c ? 0.06 * up : 0.05, 0.05 * wave(t)],
      neck: [0.16 + 0.12 * up, 0.16 * wave(t, 0.1)], head: [0.1, 0.12 * wave(t, 0.1), 0.24 * wave(t, 0.05)], breath: wave(t * 2),
      tail: c ? s.high.map((j, i) => [j[0], 0.07 * wave(t * 6, -i * 0.1) + (i === 3 ? 0.35 : 0)] as const) : swish(mixTail(s.low, s.high, 0.75), t * 5, 0.5),
    };
  },
  // Ready to jump or frightened: low and gathered.
  crouch: (t, s) => {
    const k = s.leg, balls = s.balls as readonly [Vec3, Vec3, Vec3, Vec3];
    return {
      at: [0, -k * 0.33, k * 0.04], hips: [-0.02 + 0.02 * wave(t * 2), 0.04 * wave(t * 2)], chest: [0.04], neck: [-0.18], head: [0.14],
      legs: [{ to: balls[0], lean: 0.6 }, { to: balls[1], lean: 0.6 }, { to: [balls[2][0], balls[2][1], balls[2][2] - k * 0.22], lean: 0.6, out: 0.2 }, { to: [balls[3][0], balls[3][1], balls[3][2] - k * 0.22], lean: 0.6, out: 0.2 }],
      tail: swish(s.low, t * 2, 0.25),
    };
  },
  // Push-off, flight, front paws reach for the landing.
  leap: (t, s) => {
    const push = 1 - smoothstep(0, 0.3, t), land = smoothstep(0.6, 1, t), q = 1 - push - land;
    return {
      hips: [0.5 * push + 0.25 * q - 0.3 * land], spine: [0.05 * q], loin: [0.05 * q], chest: [0.08 * q - 0.05 * land], neck: [-0.15 * push + 0.1 * land], head: [0.1 - 0.2 * q + 0.2 * land],
      legs: [
        { bend: [0.1 * push + 0.75 * q + 0.6 * land, 1.3 * push + 0.5 * q + 0.1 * land, -0.6 * push - 0.3, -0.3] }, { bend: [0.3 * push + 0.95 * q + 0.7 * land, 1.1 * push + 0.4 * q + 0.1 * land, -0.6 * push - 0.3, -0.3] },
        { bend: [-0.75 * push - 0.6 * q + 0.5 * land, 0.35 * push + 0.1 * q - 0.7 * land, -0.2 * push + 0.55 * land, -0.5] }, { bend: [-0.65 * push - 0.75 * q + 0.6 * land, 0.3 * push + 0.1 * q - 0.7 * land, -0.2 * push + 0.5 * land, -0.5] },
      ],
      tail: [[-0.2 * push + 0.3 * land], [0.1], [-0.1], [-0.2]],
    };
  },
  // The wave runs from the chest to the fluke and grows on the way.
  swim: (t, s) => {
    if (s.kind !== 'dolphin') return { at: [0, -s.leg * 0.55, 0], neck: [0.35], head: [-0.1], legs: trotLegs(t, s), tail: [[-0.1], [0], [0], [0]] };
    return {
      steady: true, chest: [0.05 * wave(t, 0.12)], loin: [0.12 * wave(t, 0)], spine: [0.17 * wave(t, -0.13)], hips: [0.1 * wave(t, 0.2)], neck: [-0.05 * wave(t, 0.12)], head: [0.02 * wave(t)],
      legs: [{ bend: [0.12 * wave(t, 0.1), 0, 0, 0] }, { bend: [0.12 * wave(t, 0.1), 0, 0, 0] }, { bend: [-0.42 * wave(t, -0.38), 0, 0, 0] }, { bend: [-0.42 * wave(t, -0.38), 0, 0, 0] }],
    };
  },
};

/** Fins do not walk; the dolphin only swims. */
const FINS: BeastPose['legs'] = [{ bend: [0, 0, 0, 0] }, { bend: [0, 0, 0, 0] }, { bend: [0, 0, 0, 0] }, { bend: [0, 0, 0, 0] }];

const TAILS: Partial<Record<AnimalKind, { low: Tail; high: Tail }>> = {
  cat: { low: [[0.95], [0.12], [-0.45], [-0.65]], high: [[-1.38], [-0.05], [0.08], [0.35]] },
  dog: { low: [[1.05], [0.12], [-0.12], [-0.3]], high: [[-0.95], [-0.62], [-0.72], [-0.75]] },
  horse: { low: [[1.12], [0.26], [0.1], [0.03]], high: [[0.55], [0.4], [0.35], [0.2]] },
};

export function poseBeast(body: BeastPoser, kind: AnimalKind, clip: BeastClip, t: number): void {
  if (kind === 'dolphin' && clip !== 'swim') {
    body.pose({ legs: FINS });
    return;
  }
  body.pose(CLIPS[clip](t, styleOf(body, kind)));
}

export function styleOf(body: BeastPoser, kind: AnimalKind): Style {
  const tails = TAILS[kind] ?? { low: [[0], [0], [0], [0]], high: [[0], [0], [0], [0]] };
  return { kind, leg: body.leg, balls: body.balls, ...tails };
}
