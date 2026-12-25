import type { LocalText } from '@contracts';
import { angleDelta, clamp, smoothstep } from '@core';

/** `routes.json`, written by `data/make_routes.py`. World metres. */
export interface RouteFile {
  piers: Record<string, string>;
  ships: Record<ShipType, ShipSize>;
  lines: LineData[];
  strait: { south: number[]; north: number[] };
}
export type ShipType = 'vapur' | 'tour' | 'motor' | 'sea-bus' | 'car-ferry';
export interface ShipSize { l: number; b: number; lie: string; gate: number; clear: number }
export interface Berth { pier: string; x: number; z: number; yaw: number; /** Side of the quay: 1 = right, -1 = left, 0 = the bow touches it. */ side: number }
export interface LineData { id: string; name: LocalText; ship: ShipType; headway: number; speed: number; /** One per call of a round. */ berths: Berth[]; legs: number[][] }

/** m/s² for gaining and losing way, and sideways in a turn; seconds at the pier. */
export interface Habit { gain: number; brake: number; side: number; stay: number }
export const HABITS: Record<ShipType, Habit> = {
  vapur: { gain: 0.07, brake: 0.05, side: 0.16, stay: 150 }, tour: { gain: 0.1, brake: 0.07, side: 0.22, stay: 110 }, motor: { gain: 0.16, brake: 0.11, side: 0.35, stay: 70 },
  'sea-bus': { gain: 0.2, brake: 0.14, side: 0.5, stay: 150 }, 'car-ferry': { gain: 0.06, brake: 0.05, side: 0.16, stay: 170 },
};

export interface SeaPoint { x: number; z: number; yaw: number }

/** Metres beside the quay in which a ship only creeps. */
const CREEP = 16, CREEP_SPEED = 0.8;

/** The way from one berth to the next with the speed allowed at every metre. */
export class Course {
  readonly length: number;
  readonly #p: Float32Array;
  readonly #s: Float32Array;
  readonly #v: Float32Array;
  readonly #habit: Habit;
  readonly #ends: readonly [Berth | null, Berth | null];
  /** -1 = goes stern first. */
  readonly sense: 1 | -1;
  readonly #open: boolean;

  /** `sense` -1 = a double-ended ship that goes stern first. `ends` null = the ship comes from and leaves for beyond the map. */
  constructor(points: readonly number[], cruise: number, habit: Habit, ends: readonly [Berth | null, Berth | null], sense: 1 | -1 = 1) {
    const n = points.length / 2, p = (this.#p = Float32Array.from(points)), s = (this.#s = new Float32Array(n)), v = (this.#v = new Float32Array(n));
    this.#habit = habit;
    this.#ends = ends;
    this.sense = sense;
    this.#open = ends[0] === null;
    for (let i = 1; i < n; i++) s[i] = s[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!);
    this.length = s[n - 1]!;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), t = (k: number): number => Math.atan2(p[k * 2 + 2]! - p[k * 2]!, p[k * 2 + 3]! - p[k * 2 + 1]!);
      const bend = Math.abs(angleDelta(t(a), t(Math.max(a, b - 1)))) / Math.max(1, s[b]! - s[a]!), end = Math.min(s[i]!, this.length - s[i]!);
      v[i] = Math.max(0.6, Math.min(cruise, Math.sqrt(habit.side / Math.max(1e-5, bend))));
      if (!this.#open && end < CREEP) v[i] = Math.min(v[i]!, CREEP_SPEED);
    }
    for (let i = 1; i < n; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * habit.gain * (s[i]! - s[i - 1]!)));
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * habit.brake * (s[i + 1]! - s[i]!)));
  }

  get habit(): Habit {
    return this.#habit;
  }

  #at(s: number): number {
    let lo = 0, hi = this.#s.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.#s[mid]! <= s) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  /** m/s the ship would have here on a free sea. */
  speed(s: number): number {
    const i = this.#at(s), t = clamp((s - this.#s[i]!) / (this.#s[i + 1]! - this.#s[i]!), 0, 1), v = this.#v[i]! + (this.#v[i + 1]! - this.#v[i]!) * t;
    return this.#open ? v : Math.min(v, Math.sqrt(2 * this.#habit.brake * Math.max(0, this.length - s)) + 0.02);
  }

  #point(s: number, out: { x: number; z: number }): void {
    const i = this.#at(s), t = (s - this.#s[i]!) / (this.#s[i + 1]! - this.#s[i]!), p = this.#p;
    out.x = p[i * 2]! + (p[i * 2 + 2]! - p[i * 2]!) * t;
    out.z = p[i * 2 + 1]! + (p[i * 2 + 3]! - p[i * 2 + 1]!) * t;
  }

  /** Middle of the ship and where its bow looks: along the way, and along the quay near the ends. */
  pose(s: number, out: SeaPoint): SeaPoint {
    const reach = 14, d = clamp(s, 0, this.length);
    this.#point(clamp(d - reach, 0, this.length), A);
    this.#point(clamp(d + reach, 0, this.length), B);
    let yaw = Math.atan2(A.x - B.x, A.z - B.z) + (this.sense < 0 ? Math.PI : 0);
    for (const [k, b] of this.#ends.entries()) {
      if (!b || b.side === 0) continue;
      const away = k ? this.length - d : d;
      if (away < 95) yaw = b.yaw + angleDelta(b.yaw, yaw) * smoothstep(22, 95, away);
    }
    this.#point(d, out);
    out.yaw = yaw;
    return out;
  }
}
const A = { x: 0, z: 0 }, B = { x: 0, z: 0 };
