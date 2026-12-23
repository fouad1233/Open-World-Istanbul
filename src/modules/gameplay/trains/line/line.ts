import type { LocalText, RailLine } from '@contracts';
import type { RailLineDef } from '@contracts';
import { Circuit, type Tracks } from './circuit.ts';
import { HABITS, Timetable } from './timetable.ts';
import { Run } from './run.ts';

/** Metres between the last car of a train and the first of the next. */
const GAP = 14;

export interface Expected { run: Run; in: number }

/** A line with all its trains, everywhere in the city at once. */
export class Line {
  readonly id: string;
  readonly name: LocalText;
  readonly def: RailLineDef;
  readonly info: RailLine;
  readonly circuit: Circuit;
  readonly table: Timetable;
  readonly runs: readonly Run[];
  /** Cars on one rope, or trams that pass each other at a loop: when one waits, all wait. */
  readonly coupled: boolean;

  constructor(tracks: Tracks, info: RailLine, def: RailLineDef, train: { length: number; width: number }, now = 0) {
    this.id = info.id;
    this.name = info.name;
    this.def = def;
    this.info = info;
    this.circuit = new Circuit(tracks, info, train.length / 2, train.width);
    const make = (meet: boolean): Timetable => new Timetable(this.circuit, def.topSpeedKmh / 3.6, HABITS[info.kind], meet), plain = make(false), pair = info.kind === 'funicular' || info.kind === 'cable-car';
    const n = pair ? 2 : Math.max(1, Math.round(plain.period / def.headwaySeconds));
    this.coupled = n === 2 && !this.circuit.loop;
    this.table = this.coupled ? make(true) : plain;
    const { period } = this.table;
    if (this.coupled) this.#makeRoom();
    this.runs = Array.from({ length: n }, (_, i) => new Run(this.table, i + 1, now + (i * period) / n));
  }

  /** Two trains on a line always meet at the same place. */
  #makeRoom(): void {
    const { table, circuit } = this, p = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, q = { ...p };
    let best = [0, 0] as [number, number], least = Infinity;
    for (let t = 0; t < table.period; t += 0.5) {
      const a = circuit.wrap(table.place(t)), b = circuit.wrap(table.place(table.wrap(t + table.period / 2)));
      if (circuit.legAt(a) !== 0 || circuit.legAt(b) !== 1) continue;
      circuit.at(a, 0, p);
      circuit.at(b, 1, q);
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < least) [best, least] = [[a, b], d];
    }
    circuit.passAt(...best);
  }

  /** Metres from the nose of a run to the tail of the one before it. */
  ahead(run: Run): number {
    if (this.runs.length < 2) return Infinity;
    const { circuit } = this, { legs, half } = circuit, next = this.runs[run.number % this.runs.length]!, gap = circuit.wrap(next.u - run.u) - 2 * half - GAP;
    const leg = legs[run.leg]!, after = legs[(run.leg + 1) % legs.length]!;
    if (legs.length < 2 || leg.leaves) return gap;
    // At a terminal the train before leaves over the crossover, against our direction: wait outside until it is clear.
    const turning = next.leg === run.leg ? circuit.wrap(leg.u1 - next.u) < 1 : circuit.wrap(next.u - after.u0) < after.clear + half + 4;
    return turning ? Math.min(gap, leg.u1 - after.clear - 2 * half - GAP - run.u) : gap;
  }

  step(dt: number): void {
    if (this.coupled && this.runs.some((r) => r.free < Infinity || r.manual)) {
      // The rope pulls both, or both wait for each other at the loop.
      const free = Math.min(...this.runs.map((r) => (r.manual ? (r.v > 0.2 ? Infinity : 0) : r.free)));
      for (const r of this.runs) r.free = free;
    }
    for (const r of this.runs) {
      if (r.manual) continue;
      if (!this.coupled) {
        const gap = this.ahead(r);
        if (gap < 160) r.free = Math.min(r.free, gap);
      }
      r.step(dt);
    }
  }

  /** Next trains at a stop, soonest first. */
  arrivals(stop: number, count: number): Expected[] {
    const { times, period } = this.table, { arrives, leaves } = times[stop]!;
    return this.runs.map((run): Expected => {
      if (!run.manual && run.t >= arrives && run.t < leaves) return { run, in: 0 };
      return { run, in: (((arrives - run.t) % period) + period) % period };
    }).sort((a, b) => a.in - b.in).slice(0, count);
  }

  /** Where a train on this leg goes: the last station of the leg. */
  destination(leg: number): string {
    const { stops, legs } = this.circuit, on = stops.filter((s) => s.leg === leg);
    return (on.length ? on : stops).at(-1)!.name + (legs[leg]?.leaves ? ' →' : '');
  }

  /** Index of the next stop from here, also while standing at one. */
  nextStop(run: Run): number {
    const { stops } = this.circuit, u = run.u;
    const i = stops.findIndex((s) => s.u > u + 0.5);
    return i < 0 ? 0 : i;
  }
}
