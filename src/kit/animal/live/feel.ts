/** Poses that answer a hand: written every frame for the one animal that is being stroked, not baked. */
import type { AnimalKind } from '@contracts/ext/animals.ts';
import { lerp } from '@core/math/index.ts';
import { lying, mixTail, sitting, wave, type Style } from '../pose/beast-clips.ts';
import type { BeastPose, LegPose, Turn } from '../pose/beast-pose.ts';

/** `side` = on the flank with the belly to the hand, `back` = rolled over with the paws in the air. */
export type Posture = 'stand' | 'sit' | 'lie' | 'side' | 'back';

/** What the animal does about the hand. Everything 0..1 unless noted; written by the gestures, smoothed by the caller. */
export interface Feel {
  /** Head up into the palm. */
  push: number;
  /** Chin lifted, throat offered. */
  chin: number;
  /** Head turned to its own left and laid onto its left side, radians. */
  turn: number;
  tilt: number;
  /** Back rises under the hand, rump rises at the root of the tail. */
  arch: number;
  rump: number;
  tail: number;
  /** The tail trembles (cat) or wags with the whole rear (dog). */
  shiver: number;
  wag: number;
  /** Weight against the person, -1 = to its left. */
  lean: number;
  jaw: number;
  /** A front paw held out; its side is that of `lean`. */
  paw: number;
  /** Neck stretched forward and down to a hand that is offered. */
  sniff: number;
}

export const calm = (): Feel => ({ push: 0, chin: 0, turn: 0, tilt: 0, arch: 0, rump: 0, tail: 0, shiver: 0, wag: 0, lean: 0, jaw: 0, paw: 0, sniff: 0 });

const plus = (a: Turn | undefined, pitch: number, yaw = 0, roll = 0): Turn => [(a?.[0] ?? 0) + pitch, (a?.[1] ?? 0) + yaw, (a?.[2] ?? 0) + roll];

/** `t` = seconds; `side` = where the person is, seen from the animal: 1 = on its right, -1 = on its left. */
export function feelPose(posture: Posture, s: Style, f: Feel, t: number, side: 1 | -1): BeastPose {
  const base = posture === 'stand' ? standing(s, f, t) : posture === 'sit' ? seated(s, f, t, side) : posture === 'lie' ? lying(t / 5, s) : rolled(posture, s, t, side);
  const cat = s.kind === 'cat', low = posture === 'side' || posture === 'back', k = low ? 0.35 : 1, sniff = f.sniff * (posture === 'stand' ? 1 : 0.6);
  base.neck = plus(base.neck, (0.26 * f.push + 0.3 * f.chin) * k - 0.42 * sniff, 0.5 * f.turn, 0.3 * f.tilt);
  base.head = plus(base.head, (0.1 * f.push + 0.55 * f.chin) * k + 0.3 * sniff, 0.5 * f.turn, 0.7 * f.tilt);
  base.jaw = (base.jaw ?? 0) + f.jaw;
  if (cat && posture === 'lie') base.tail = base.tail!.map((j, i) => [j[0], (j[1] ?? 0) + 0.12 * f.shiver * wave(t * 0.7, -i * 0.13)] as const);
  if (!cat && posture !== 'stand') base.tail = base.tail!.map((j, i) => [j[0], (j[1] ?? 0) + 0.45 * f.wag * wave(t * 2.1, -i * 0.12)] as const);
  return base;
}

function standing(s: Style, f: Feel, t: number): BeastPose {
  const k = s.leg, cat = s.kind === 'cat', wag = f.wag * wave(t * 2.2), tail = mixTail(s.low, s.high, f.tail);
  return {
    at: [0.09 * k * f.lean, k * (0.05 * f.arch + 0.05 * f.rump - 0.01), 0],
    // The rear swings against the shoulders, as dogs do that mean it.
    hips: [(cat ? 0.12 : 0.03) * f.arch - 0.13 * f.rump, 0.1 * wag, -0.1 * f.lean + 0.05 * wag],
    spine: [(cat ? -0.15 : -0.04) * f.arch + 0.05 * f.rump, -0.07 * wag], loin: [(cat ? -0.13 : -0.03) * f.arch + 0.05 * f.rump, -0.07 * wag],
    chest: [(cat ? 0.12 : 0.04) * f.arch, 0.03 * wag, 0.04 * f.lean], neck: [cat ? 0 : 0.04], head: [0], breath: wave(t * 0.4),
    tail: cat
      ? tail.map((j, i) => [j[0], 0.05 * f.shiver * wave(t * 9, -i * 0.12) + 0.05 * wave(t * 0.35, -i * 0.1) + (i === 3 ? 0.35 * f.tail : 0)] as const)
      : tail.map((j, i) => [j[0], 0.62 * f.wag * wave(t * 2.2, -0.05 - i * 0.12)] as const),
  };
}

function seated(s: Style, f: Feel, t: number, side: 1 | -1): BeastPose {
  const p = sitting(t / 5, s), k = s.leg;
  // The baked dog looks up to somebody who stands; this one is at eye level.
  if (s.kind === 'dog') {
    p.neck = plus(p.neck, -0.12);
    p.head = plus(p.head, -0.3);
  }
  if (f.paw > 0.01) {
    const i = side > 0 ? 1 : 0, ball = s.balls[i]!, legs = [...p.legs!] as LegPose[], up = f.paw;
    legs[i] = { to: [ball[0] * lerp(1, 2.2, up), lerp(ball[1], k * 0.86, up), ball[2] - k * lerp(0, 0.46, up)], lean: lerp(-0.08, 0.7, up), toe: -0.6 * up };
    p.legs = legs as unknown as BeastPose['legs'];
    p.chest = plus(p.chest, 0, 0, -0.08 * side * up);
  }
  return p;
}

/** Lying with the belly towards the person; the other flank is the mirror image. */
function rolled(posture: 'side' | 'back', s: Style, t: number, side: 1 | -1): BeastPose {
  const over = posture === 'back', cat = s.kind === 'cat', breath = wave(t * 0.3), paddle = wave(t * 0.55), curl = cat ? 0.12 : 0.04;
  const p: BeastPose = {
    rest: true, breath: breath * 1.4, hips: [0.04, 0, side * (over ? 2.45 + 0.07 * paddle : 1.5)], spine: [-curl, 0.03 * paddle, 0.04 * side], loin: [-curl, 0, 0.04 * side], chest: [-curl, 0, (over ? -0.1 : 0.05) * side],
    neck: [over ? 0.1 : -0.05, 0, (over ? -0.35 : 0) * side], head: [over ? 0.12 : -0.06, 0, (over ? -0.35 : 0) * side],
    tail: [[over ? 0.2 : 0.3, 0.1 * side], [0.1, 0], [0.08, 0], [0.05, 0.1 * wave(t * 0.4)]],
    legs: over
      ? [{ bend: [0.75 + 0.1 * paddle, 1.25, -1.0, -0.5], splay: 0.28 }, { bend: [0.9 - 0.1 * paddle, 1.1, -1.0, -0.5], splay: 0.28 }, { bend: [0.5, -1.15 + 0.12 * paddle, 0.7, -0.3], splay: 0.36 }, { bend: [0.7, -1.3 - 0.12 * paddle, 0.7, -0.3], splay: 0.36 }]
      : [{ bend: [0.35, 0.5, -0.6, -0.3], splay: -0.06 }, { bend: [0.6 + 0.08 * paddle, 0.55, -0.7, -0.3], splay: 0.12 }, { bend: [0.2, -0.3, 0.2, -0.1], splay: -0.08 }, { bend: [0.45, -0.6, 0.35, -0.1], splay: 0.16 }],
  };
  // The bends are written for the left flank on the ground.
  if (side < 0) p.legs = [p.legs![1], p.legs![0], p.legs![3], p.legs![2]];
  return p;
}

/** Name of the baked clip that lies closest to a posture: where the animal goes on when the hand has gone. */
export const CLIP_OF = { stand: 'stand', sit: 'sit', lie: 'lie', side: 'side', back: 'side' } as const satisfies Record<Posture, string>;
export const strokable = (kind: AnimalKind): kind is 'cat' | 'dog' => kind === 'cat' || kind === 'dog';
