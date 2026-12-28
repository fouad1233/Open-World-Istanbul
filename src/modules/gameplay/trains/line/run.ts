import { clamp } from '@core';
import type { Timetable } from './timetable.ts';

/** m/s² when somebody jumps in front of the train. */
const EMERGENCY = 2.6;
/** Metres kept to whatever is in the way. */
const KEEP = 2;
/** A late train has shorter stops and runs a little faster. */
const HURRY_DWELL = 1.8, HURRY_RUN = 1.05;
/** Seconds with open doors that nobody can take away. */
const SHORTEST = 9;

/** One train on its round. It lives by its own clock `t`; whatever holds it up makes this clock late, never the picture jumpy. */
export class Run {
  readonly table: Timetable;
  readonly number: number;
  /** Own clock, 0..period. */
  t: number;
  /** Metres per second. */
  v = 0;
  /** Seconds behind the timetable. */
  late = 0;
  /** Metres ahead that are free. The owner writes it before `step`; `hard` = stop as fast as possible. */
  free = Infinity;
  hard = false;
  /** The player drives: the clock follows the train. */
  manual = false;
  #u: number;

  constructor(table: Timetable, number: number, t: number) {
    this.table = table;
    this.number = number;
    this.t = table.wrap(t);
    this.#u = table.place(this.t);
    this.v = table.speed(this.t);
  }

  /** Metres on the circuit, 0..length. */
  get u(): number {
    return this.table.circuit.wrap(this.#u);
  }
  /** The same on its leg: at the seam `u` starts again at 0 while the train still stands on the end of the last leg. */
  get along(): number {
    const { circuit } = this.table, { u } = this, { length } = circuit.legs, end = circuit.legs[this.leg]!;
    return !circuit.loop && this.leg === length - 1 && u < 1 && end.u1 - u > 1 ? u + circuit.length : u;
  }
  get leg(): number {
    const { circuit } = this.table;
    // Standing at the very end of a leg the train still belongs to it.
    return circuit.legs.length > 1 && !circuit.loop ? circuit.legAt(circuit.wrap(this.#u - 0.001)) : 0;
  }
  /** Stop where it stands with a right to open its doors, or -1. */
  get stop(): number {
    return this.manual ? -1 : this.table.standsAt(this.t);
  }
  /** Seconds until it leaves the stop where it stands. */
  get leavesIn(): number {
    const i = this.stop;
    return i < 0 ? 0 : (this.table.times[i]!.leaves - this.t) / (this.late > 5 ? HURRY_DWELL : 1);
  }
  get away(): boolean {
    return !this.manual && this.table.away(this.t);
  }

  step(dt: number): void {
    const { table } = this, stop = table.standsAt(this.t), before = this.t;
    if (stop >= 0) {
      const { leaves, arrives } = table.times[stop]!, stood = this.t - arrives, k = this.late > 5 && stood > SHORTEST ? HURRY_DWELL : 1;
      this.t += dt * k;
      this.v = 0;
      // Doors may be shut, but the way is not free: wait at the platform.
      if (this.t >= leaves && this.free < 12) this.t = leaves - 1e-4;
      this.#u = table.place(Math.min(this.t, table.period));
    } else {
      const brake = this.hard ? EMERGENCY : table.habit.brake * 1.25, cap = this.free === Infinity ? Infinity : Math.sqrt(2 * brake * Math.max(0, this.free - KEEP));
      const plan = table.speed(this.t), want = Math.min(this.v + table.habit.gain * dt, cap);
      if (want >= plan - 1e-3) {
        // Coming back from beyond the map it is at full speed.
        this.v = plan === 0 && table.away(this.t) ? 99 : plan;
        this.t += dt * (this.late > 5 ? HURRY_RUN : 1);
        this.#u = table.place(Math.min(this.t, table.period));
      } else {
        this.v = Math.max(0, want, this.v - EMERGENCY * dt);
        if (this.v > 0) this.move(this.v * dt);
      }
    }
    this.late = Math.max(0, this.late + dt - (this.t - before));
    if (this.t >= table.period) this.t -= table.period;
  }

  /** Jumps ahead in time, for tests and pictures. */
  skip(seconds: number): void {
    this.t = this.table.wrap(this.t + seconds);
    this.#u = this.table.place(this.t);
    this.v = this.table.speed(this.t);
  }

  /** Goes on by hand: the clock is set to the place. */
  move(ds: number): void {
    const { circuit } = this.table;
    this.#u = circuit.wrap(this.#u + ds);
    this.t = Math.min(this.table.time(this.#u), this.table.period - 1e-6);
  }

  /** The player gave the train back: it goes on from where it stands. */
  resume(): void {
    this.manual = false;
    this.v = clamp(this.v, 0, this.table.speed(this.t) + 0.01);
  }
}
