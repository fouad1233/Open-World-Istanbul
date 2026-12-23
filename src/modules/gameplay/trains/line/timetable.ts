import type { RailKind } from '@contracts';
import type { Circuit } from './circuit.ts';

/** How a kind of train is driven. m/s² for gaining and losing speed and for sideways push in curves, seconds with open doors. */
export interface Habit { gain: number; brake: number; side: number; dwell: number; turn: number }

export const HABITS: Record<RailKind, Habit> = {
  tram: { gain: 0.9, brake: 1, side: 0.8, dwell: 22, turn: 55 },
  'nostalgic-tram': { gain: 0.5, brake: 0.6, side: 0.5, dwell: 25, turn: 60 },
  metro: { gain: 1, brake: 1, side: 1, dwell: 24, turn: 70 },
  rail: { gain: 0.8, brake: 0.9, side: 0.9, dwell: 28, turn: 110 },
  funicular: { gain: 0.4, brake: 0.4, side: 9, dwell: 40, turn: 40 },
  'cable-car': { gain: 0.25, brake: 0.25, side: 9, dwell: 35, turn: 35 },
};

/** Metres between two entries of the speed curve. */
const STEP = 4;
/** Seconds a train that left the map stays away. */
const AWAY = 75;

/** A stop with its place in the timetable of the circuit. */
export interface StopTime { arrives: number; leaves: number }

/**
 * Where a train is at every second of one round. Within a cell the speed changes evenly, so the picture is smooth and the train
 * stands exactly at its mark; a round lasts `period` seconds.
 */
export class Timetable {
  readonly circuit: Circuit;
  readonly habit: Habit;
  readonly period: number;
  readonly times: readonly StopTime[];
  readonly #u: Float64Array;
  readonly #v: Float32Array;
  readonly #t: Float64Array;

  /** `meet`: two trains on a single track pass each other in the middle of the line, so one of the ends gets a longer break. */
  constructor(circuit: Circuit, top: number, habit: Habit = HABITS[circuit.kind], meet = false) {
    this.circuit = circuit;
    this.habit = habit;
    const { stops, legs, length, loop } = circuit, u: number[] = [], v: number[] = [], t: number[] = [], times: StopTime[] = [];
    // Marks where the speed is zero: every stop, and the far ends of lines that leave the map are passed at full speed.
    const marks = stops.map((s, i) => ({ u: s.u, stop: i, zero: true, wait: s.terminal ? habit.turn : habit.dwell }));
    if (!loop) for (const l of legs) if (l.leaves) marks.push({ u: l.u1, stop: -1, zero: false, wait: AWAY });
    marks.sort((a, b) => a.u - b.u);
    // A round starts at the first mark, so that no stretch runs over the seam.
    const first = marks[0]!;
    const breaks = meet ? evenBreaks(circuit, top, habit) : [0, 0];
    for (const m of marks) if (m.stop >= 0 && stops[m.stop]!.terminal) m.wait += breaks[stops[m.stop]!.leg]!;
    let clock = 0;
    for (const [i, m] of marks.entries()) {
      if (m.stop >= 0) times[m.stop] = { arrives: clock, leaves: clock + m.wait };
      u.push(m.u, m.u);
      v.push(m.zero ? 0 : -1, m.zero ? 0 : -1);
      t.push(clock, (clock += m.wait));
      const next = marks[i + 1] ?? { ...first, u: first.u + length }, span = next.u - m.u, cells = Math.max(2, Math.ceil(span / STEP)), ds = span / cells;
      const limit = new Float64Array(cells + 1);
      for (let k = 0; k <= cells; k++) limit[k] = Math.min(top, Math.sqrt(habit.side * circuit.radius(circuit.wrap(m.u + k * ds))));
      if (m.zero) limit[0] = 0;
      if (next.zero) limit[cells] = 0;
      for (let k = 1; k <= cells; k++) limit[k] = Math.min(limit[k]!, Math.sqrt(limit[k - 1]! ** 2 + 2 * habit.gain * ds));
      for (let k = cells - 1; k >= 0; k--) limit[k] = Math.min(limit[k]!, Math.sqrt(limit[k + 1]! ** 2 + 2 * habit.brake * ds));
      if (!m.zero) v[v.length - 1] = limit[0]!;
      for (let k = 1; k <= cells; k++) {
        clock += (2 * ds) / (limit[k - 1]! + limit[k]!);
        if (k === cells) {
          if (!next.zero && marks[i + 1]) v.push(limit[k]!), u.push(m.u + span), t.push(clock);
          break;
        }
        u.push(m.u + k * ds);
        v.push(limit[k]!);
        t.push(clock);
      }
    }
    for (let i = 0; i < v.length; i++) if (v[i]! < 0) v[i] = i > 0 ? v[i - 1]! : 0;
    // The seam: back at the first mark.
    u.push(first.u + length);
    v.push(first.zero ? 0 : v[1]!);
    t.push(clock);
    this.#u = Float64Array.from(u);
    this.#v = Float32Array.from(v);
    this.#t = Float64Array.from(t);
    this.period = clock;
    this.times = times;
  }

  wrap(t: number): number {
    return ((t % this.period) + this.period) % this.period;
  }

  /** Last entry with a value not above `x`. */
  static find(list: Float64Array, x: number): number {
    let lo = 0, hi = list.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (list[mid]! <= x) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  /** Metres on the circuit, not wrapped at the seam. `t` in 0..period. */
  place(t: number): number {
    const i = Timetable.find(this.#t, t), span = this.#t[i + 1]! - this.#t[i]!, dt = t - this.#t[i]!, v0 = this.#v[i]!, v1 = this.#v[i + 1]!, ds = this.#u[i + 1]! - this.#u[i]!;
    if (ds <= 0 || span <= 0) return this.#u[i]!;
    return this.#u[i]! + Math.min(ds, v0 * dt + ((v1 - v0) * dt * dt) / (2 * span));
  }

  speed(t: number): number {
    const i = Timetable.find(this.#t, t), span = this.#t[i + 1]! - this.#t[i]!;
    if (this.#u[i + 1]! <= this.#u[i]! || span <= 0) return 0;
    return this.#v[i]! + ((this.#v[i + 1]! - this.#v[i]!) * (t - this.#t[i]!)) / span;
  }

  /** When a train that never waits is at `u` (0..length); at a mark: the moment it leaves. */
  time(u: number): number {
    const first = this.#u[0]!, x = u < first ? u + this.circuit.length : u, i = Timetable.find(this.#u, x), ds = this.#u[i + 1]! - this.#u[i]!, span = this.#t[i + 1]! - this.#t[i]!, v0 = this.#v[i]!, v1 = this.#v[i + 1]!, d = x - this.#u[i]!;
    if (ds <= 0) return this.#t[i + 1]!;
    const a = (v1 - v0) / span;
    return this.#t[i]! + (Math.abs(a) < 1e-6 ? d / Math.max(v0, 1e-6) : (Math.sqrt(Math.max(0, v0 * v0 + 2 * a * d)) - v0) / a);
  }

  /** The stop where a train stands at `t`, or -1. */
  standsAt(t: number): number {
    const { times } = this;
    for (let i = 0; i < times.length; i++) if (t >= times[i]!.arrives && t < times[i]!.leaves) return i;
    return -1;
  }

  /** Off the map between the two directions. */
  away(t: number): boolean {
    const i = Timetable.find(this.#t, t), u = this.#u[i]!;
    return this.#u[i + 1]! <= u && this.circuit.legs.some((l) => l.leaves && Math.abs(this.circuit.wrap(l.u1) - this.circuit.wrap(u)) < 0.01);
  }
}

/** Extra seconds at the end of each leg so that both trains stand at the middle station together. */
function evenBreaks(circuit: Circuit, top: number, habit: Habit): [number, number] {
  const { stops } = circuit, plain = new Timetable(circuit, top, habit), out = stops.findIndex((s) => s.leg === 0 && !s.terminal && Math.abs(s.u / circuit.legs[0]!.u1 - 0.5) < 0.2);
  const back = out < 0 ? -1 : stops.findIndex((s) => s.leg === 1 && s.name === stops[out]!.name);
  if (back < 0) return [0, 0];
  const far = plain.wrap(plain.times[back]!.arrives - plain.times[out]!.arrives), extra = plain.period - 2 * far;
  return extra > 0 ? [extra, 0] : [0, -extra];
}
