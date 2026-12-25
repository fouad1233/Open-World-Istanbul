import { hash2 } from '@core';
import { Course, type Habit, type RouteFile, type SeaPoint } from './course.ts';
import { FerryLine } from './line.ts';
import { EVERY, giveWay, type Mover } from './traffic.ts';
import { Voyage } from './voyage.ts';
import type { ShipKind } from '@contracts/ext/ferries.ts';

const BIG: Habit = { gain: 0.02, brake: 0.03, side: 0.12, stay: 0 };
/** Length and beam of the ships that pass through, and seconds between two in one direction. */
const PASSING: ReadonlyArray<{ kind: ShipKind; l: number; b: number }> = [
  { kind: 'container', l: 230, b: 32 }, { kind: 'tanker', l: 183, b: 32 }, { kind: 'bulk', l: 150, b: 24 }, { kind: 'container', l: 170, b: 27 }, { kind: 'trawler', l: 28, b: 8 },
];
/** m/s: ten knots is the limit in the strait, so nobody overtakes. */
const TRANSIT = 5.1;
const HEADWAY = 780;
/** The ships decide one after the other, spread over a second. */
const TURNS = 12;

/** Anything that keeps to the rules at sea: a voyage with its place in the order. */
export class Sailor implements Mover {
  readonly voyage: Voyage;
  /** Seconds it has not moved at sea. Whoever waited too long goes first. */
  waited = 0;
  readonly #rank: number;
  readonly line: FerryLine | null;
  readonly kind: ShipKind | null;
  constructor(voyage: Voyage, rank: number, line: FerryLine | null, kind: ShipKind | null = null) {
    this.voyage = voyage;
    this.#rank = rank;
    this.line = line;
    this.kind = kind;
  }
  get rank(): number { return this.#rank + (this.waited > 60 ? 500 + this.waited : 0); }
  get at(): Voyage['at'] { return this.voyage.at; }
  get velocity(): Voyage['velocity'] { return this.voyage.velocity; }
  get length(): number { return this.voyage.length; }
  get beam(): number { return this.voyage.beam; }
  get ease(): number { return this.voyage.ease; }
  get state(): Mover['state'] {
    const { wait, taken } = this.voyage;
    return taken || wait > 4 ? 'lies' : wait > 0 ? 'leaves' : 'sea';
  }
  get swerve(): number { return this.voyage.swerve; }
  predict(ease: number, swerve: number, out: SeaPoint[]): void { this.voyage.predict(ease, swerve, out, EVERY); }
  steer(ease: number, swerve: number): void {
    const v = this.voyage;
    this.waited = v.wait > 0 || v.v > 0.3 || v.hold < Infinity ? 0 : this.waited + 1;
    v.swerve = swerve;
    v.ease = this.waited > 240 ? Math.max(ease, 0.3) : ease;
  }
}

/** Everything afloat that belongs to this module, as numbers. */
export class Harbour {
  readonly lines: readonly FerryLine[];
  readonly sailors: readonly Sailor[];
  /** A boat of the player: everybody keeps clear of it. */
  guest: Mover | null = null;
  #clock = 0;
  #turn = 0;

  constructor(file: RouteFile) {
    this.lines = file.lines.map((l) => new FerryLine(l, file.ships[l.ship]));
    const out: Sailor[] = [];
    for (const line of this.lines) for (const v of line.ships) out.push(new Sailor(v, v.length + out.length * 0.01, line));
    for (const [way, points] of [file.strait.south, file.strait.north].entries()) {
      const open = new Course(points, 9, BIG, [null, null]), n = Math.max(1, Math.round(open.length / 5 / HEADWAY));
      for (let i = 0; i < n; i++) {
        const p = PASSING[Math.floor(hash2(i, way + 3) * PASSING.length)]!, course = new Course(points, TRANSIT, BIG, [null, null]), v = new Voyage(`strait/${way}/${i}`, [course], p);
        v.put(0, ((i + 0.3 + way * 0.4) / n) * course.length, TRANSIT, 0);
        out.push(new Sailor(v, 1000 + p.l + i * 0.01, null, p.kind));
      }
    }
    this.sailors = out;
  }

  step(dt: number): void {
    this.#clock += dt;
    const all = this.guest ? [...this.sailors, this.guest] : this.sailors;
    if (dt >= 1) giveWay(all);
    else for (const turn = Math.floor(this.#clock * TURNS); this.#turn !== turn % TURNS;) giveWay(all, (this.#turn = (this.#turn + 1) % TURNS), TURNS);
    if (this.#clock >= 1) {
      this.#clock %= 1;
      for (const l of this.lines) l.keepClear();
    }
    for (const s of this.sailors) s.voyage.step(dt);
  }
}
