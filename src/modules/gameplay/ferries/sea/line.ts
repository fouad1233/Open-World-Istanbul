import type { LocalText } from '@contracts';
import { Course, HABITS, type Berth, type LineData, type ShipSize } from './course.ts';
import { Voyage } from './voyage.ts';

/** Metres before a berth where a ship waits until it is free: outside of the way of the one that leaves. */
const outside = (length: number): number => 170 + length * 4;

/** A ferry line: its berths, its courses and its ships. */
export class FerryLine {
  readonly id: string;
  readonly name: LocalText;
  readonly data: LineData;
  readonly size: ShipSize;
  readonly courses: readonly Course[];
  readonly ships: readonly Voyage[];
  /** Seconds of a round on a free sea. */
  readonly round: number;
  /** Seconds from the start of the round until the ship leaves on leg i. */
  readonly #leaves: number[] = [];
  /** Per leg: seconds under way every 4 s, as metres. */
  readonly #logs: Float32Array[] = [];

  constructor(data: LineData, size: ShipSize) {
    this.id = data.id;
    this.name = data.name;
    this.data = data;
    this.size = size;
    const n = data.berths.length, habit = HABITS[data.ship];
    this.courses = data.legs.map((points, i) => new Course(points, data.speed, habit, [this.berthOf(i), this.berthOf((i + 1) % n)], size.lie === 'bow' && i % 2 === 0 ? -1 : 1));
    // One trial round tells how long everything takes.
    const trial = new Voyage('', this.courses, size);
    let clock = 0;
    for (let i = 0; i < n; i++) {
      this.#leaves.push(clock + habit.stay);
      clock += habit.stay;
      const log: number[] = [];
      trial.put(i, 0, 0, 0);
      for (let k = 0; trial.leg === i && k < 40_000; k++) {
        if (k % 8 === 0) log.push(trial.s);
        trial.step(0.5);
        clock += 0.5;
      }
      this.#logs.push(Float32Array.from(log));
    }
    this.round = clock;
    const count = Math.max(1, Math.round(clock / data.headway));
    this.ships = Array.from({ length: count }, (_, i) => {
      const v = new Voyage(`${data.id}/${i + 1}`, this.courses, size);
      this.#place(v, (i * clock) / count);
      return v;
    });
  }

  berthOf(leg: number): Berth {
    return this.data.berths[leg]!;
  }

  #place(v: Voyage, t: number): void {
    let leg = 0;
    while (leg < this.#leaves.length - 1 && t >= this.#leaves[leg + 1]! - v.course.habit.stay) leg++;
    const under = t - this.#leaves[leg]!;
    if (under < 0) return v.put(leg, 0, 0, -under);
    const s = this.#logs[leg]![Math.min(this.#logs[leg]!.length - 1, Math.floor(under / 4))]!;
    v.put(leg, s, this.courses[leg]!.speed(s), 0);
  }

  /** Seconds since the start of its round. */
  timeOf(v: Voyage): number {
    if (v.wait > 0) return this.#leaves[v.leg]! - v.wait;
    const log = this.#logs[v.leg]!;
    let lo = 0, hi = log.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (log[mid]! <= v.s) lo = mid; else hi = mid - 1;
    }
    return this.#leaves[v.leg]! + lo * 4;
  }

  /** Seconds until a ship calls at a pier next; 0 while it lies there. */
  arrivals(pier: string): Array<{ ship: Voyage; in: number; to: string }> {
    const out: Array<{ ship: Voyage; in: number; to: string }> = [], n = this.data.berths.length;
    for (const [i, b] of this.data.berths.entries()) {
      if (b.pier !== pier) continue;
      const at = this.#leaves[i]! - this.courses[i]!.habit.stay;
      for (const ship of this.ships) {
        if (ship.taken) continue;
        out.push({ ship, in: ship.leg === i && ship.wait > 0 ? 0 : (((at - this.timeOf(ship)) % this.round) + this.round) % this.round, to: this.berthOf((i + 1) % n).pier });
      }
    }
    return out.sort((a, b) => a.in - b.in);
  }

  /** Nobody enters a berth where another ship of the line lies or is just leaving. */
  keepClear(): void {
    const n = this.data.berths.length, OUTSIDE = outside(this.size.l);
    for (const v of this.ships) {
      v.hold = Infinity;
      const left = v.course.length - v.s, goal = (v.leg + 1) % n;
      if (v.wait > 0 || v.taken || left > OUTSIDE * 4) continue;
      for (const o of this.ships) {
        if (o === v || o.taken) continue;
        if (o.leg === goal && (o.wait > 0 || o.s < 200)) v.hold = Math.min(v.hold, Math.max(v.s, v.course.length - OUTSIDE));
        else if (o.leg === v.leg && o.wait === 0 && o.s > v.s && o.s - v.s < 500) v.hold = Math.min(v.hold, Math.max(v.s, o.course.length - o.s < 300 ? v.course.length - OUTSIDE : o.s - v.length * 1.6));
      }
    }
  }
}
