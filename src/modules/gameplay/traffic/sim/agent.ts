import type { Rng } from '@contracts';
import type { Arc } from '../net/net.ts';
import type { Turn } from '../net/turn.ts';

/** What the driver is waiting for. */
export type Reason = 'free' | 'leader' | 'light' | 'way' | 'obstacle' | 'stop' | 'end';
export type StopKind = 'bus' | 'dolmus' | 'taxi' | 'double' | 'goal';

/** Character of a driver. */
export interface Temper {
  /** Factor on the speed limit. */
  pace: number;
  /** Seconds to the car ahead, metres at a standstill. */
  headway: number;
  space: number;
  /** m/s². */
  pull: number;
  brake: number;
  /** 0 = saint, 1 = squeezes in everywhere. */
  rude: number;
  /** Keeps going at red when nobody comes. */
  outlaw: boolean;
}

export interface Body {
  length: number;
  width: number;
  wheelbase: number;
  /** Rides between the lanes. */
  slim: boolean;
}

/** Something on the road that is no agent, seen from the front bumper. */
export interface Obstacle {
  /** Metres of free road before it. */
  gap: number;
  /** m/s along the road, negative = comes closer. */
  speed: number;
  /** Sideways coordinate of its middle, and half its width. */
  u: number;
  half: number;
  length: number;
  /** A person or an animal: never squeeze past close by. */
  alive: boolean;
  /** Nobody is on the road yet, but wants to cross here. */
  polite: boolean;
}

export interface Halt { arc: number; s: number; seconds: number; kind: StopKind; reached: boolean }

/** One driver with a car on the lanes. `s` and `u` belong to the front axle. */
export interface Agent {
  readonly id: number;
  readonly body: Body;
  temper: Temper;
  arc: Arc;
  lane: number;
  s: number;
  u: number;
  v: number;
  /** m/s² of the last step, for the brake lamps. */
  a: number;
  /** Curve being driven and metres into it; `arc` is still the road before it. */
  turn: Turn | null;
  p: number;
  /** Sideways distance from the lane while in a curve. */
  drift: number;
  /** Arcs to come, at least two where the network allows it. */
  plan: number[];
  /** Fixed way to a goal; a wanderer has none. */
  routed: boolean;
  goal: { arc: number; s: number } | null;
  arrived: boolean;
  /** Junction curves this driver has claimed, nearest first. */
  claims: Array<{ turn: Turn }>;
  /** Metres to the left or right of the lane, to pass something; ends `until` metres along `arc`. */
  dodge: { u: number; arc: number; until: number } | null;
  /** Way round something that others keep it from taking: where it would like to drive, and how far. They let it in. */
  asks: { u: number; until: number } | null;
  /** Who or what fills the road behind the junction it waits for. */
  behind: { readonly calm: boolean } | null;
  halt: Halt | null;
  reason: Reason;
  /** Seconds without moving, and without moving for no good reason. */
  still: number;
  /** Stands at a red light, or behind somebody who does. */
  calm: boolean;
  stuck: number;
  /** Seconds waited at this junction. */
  waited: number;
  /** Seconds left of making room for a siren, of panic, of being held by something outside. */
  aside: number;
  panic: number;
  /** Seconds until lanes are thought about again. */
  think: number;
  /** Seconds since the last decision. */
  owed: number;
  /** Light of the last step, to notice green. */
  light: 'green' | 'yellow' | 'red' | 'none';
  /** Road at whose end it runs the red light; -1 = none. */
  ran: number;
  /** When to press the horn, and until when it sounds (sim time). */
  honkAt: number;
  honkUntil: number;
  obstacle: Obstacle | null;
  /** Front axle, rear axle and height of the picture. */
  fx: number;
  fz: number;
  rx: number;
  rz: number;
  y: number;
  yaw: number;
  /** Own top speed, m/s. */
  top: number;
}

export function temperOf(rng: Rng, kind: 'car' | 'taxi' | 'heavy' | 'courier' | 'calm' | 'hurried'): Temper {
  const rude = kind === 'calm' ? 0 : kind === 'taxi' || kind === 'hurried' ? rng.range(0.6, 1) : kind === 'courier' ? 1 : kind === 'heavy' ? rng.range(0.1, 0.5) : rng.range(0.1, 0.95);
  const heavy = kind === 'heavy';
  return {
    pace: (heavy ? 0.85 : 0.92) + rude * (kind === 'hurried' ? 0.6 : heavy ? 0.1 : 0.32), headway: 1.35 - rude * 0.65, space: 1.9 - rude * 0.9, pull: heavy ? 1.1 : 1.6 + rude * 1.2, brake: 2.4 + rude * 0.8, rude,
    outlaw: kind === 'courier' ? rng.chance(0.25) : kind === 'taxi' ? rng.chance(0.04) : false,
  };
}

/** Metres from the front axle to the front bumper. */
export const nose = (a: Agent): number => (a.body.length - a.body.wheelbase) / 2;
/** Metres from the front axle back to the rear bumper. */
export const rear = (a: Agent): number => a.body.length - nose(a);

/** Intelligent driver model: acceleration for a wish and for what is ahead. */
export function follow(a: Agent, wish: number, gap: number, speed: number): number {
  const { headway, space, pull, brake } = a.temper, dv = a.v - speed, want = space + Math.max(0, a.v * headway + (a.v * dv) / (2 * Math.sqrt(pull * brake)));
  const near = want / Math.max(gap, 0.1);
  return Math.max(-9, pull * (1 - Math.min(4, a.v / Math.max(wish, 0.1)) ** 4 - near * near));
}
