/**
 * The gull steals simit: hold to climb, let go to glide. Passengers of the ferry throw simits, chimney smoke, kites and crows
 * are in the way. Pure numbers; one unit is the height of the picture.
 */
import type { Rng } from '@contracts';

export type ThingKind = 'simit' | 'crow' | 'kite' | 'tea';
export interface Thing { kind: ThingKind; x: number; y: number; vx: number; vy: number; spin: number; gone: boolean }

const LIFT = 2.5, WEIGHT = 1.75, TOP = 0.75;
/** The gull stays at this place, everything else flies past. */
export const GULL_X = 0.32;
const REACH: Record<ThingKind, number> = { simit: 0.075, tea: 0.07, crow: 0.062, kite: 0.066 };
const FLOOR = 0.86;

export class GullSim {
  readonly things: Thing[] = [];
  y = 0.4;
  vy = 0;
  score = 0;
  /** Simits in a row without letting one fall. */
  combo = 0;
  lives = 3;
  time = 0;
  /** Seconds the gull blinks after a bump. */
  hurt = 0;
  /** Double speed of the wings: a sip of tea. */
  tea = 0;
  readonly #rng: Rng;
  readonly #width: number;
  #next = 0.8;
  #enemy = 3.5;

  /** `width` in heights of the picture. */
  constructor(rng: Rng, width: number) {
    this.#rng = rng;
    this.#width = width;
  }

  get over(): boolean {
    return this.lives <= 0;
  }

  /** Grows from 1 to about 2.4 in two minutes. */
  get speed(): number {
    return 1 + Math.min(1.4, this.time / 85);
  }

  step(dt: number, climb: boolean): ThingKind | null {
    if (this.over) return null;
    this.time += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    this.tea = Math.max(0, this.tea - dt);
    this.vy = Math.min(TOP, Math.max(-TOP, this.vy + (climb ? -LIFT : WEIGHT) * dt));
    this.y += this.vy * dt;
    if (this.y < 0.06) this.y = 0.06, this.vy = 0;
    // The railing of the ferry is hard, but nobody dies of it.
    if (this.y > FLOOR) this.y = FLOOR, this.vy = -0.45;
    this.#spawn(dt);
    let met: ThingKind | null = null;
    for (const t of this.things) {
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if (t.kind === 'simit' || t.kind === 'tea') t.vy += 0.42 * dt;
      t.spin += dt * 3;
      if (!t.gone && Math.hypot(t.x - GULL_X, t.y - this.y) < REACH[t.kind] + 0.03) met = this.#meet(t) ?? met;
      if (!t.gone && t.kind === 'simit' && t.y > 0.99) {
        t.gone = true;
        this.combo = 0;
      }
    }
    for (let i = this.things.length - 1; i >= 0; i--) if (this.things[i]!.gone || this.things[i]!.x < -0.15) this.things.splice(i, 1);
    return met;
  }

  #meet(t: Thing): ThingKind | null {
    if (t.kind === 'simit') {
      t.gone = true;
      this.combo++;
      this.score += 1 + Math.floor(this.combo / 5) + (this.tea > 0 ? 1 : 0);
    } else if (t.kind === 'tea') {
      t.gone = true;
      this.tea = 7;
    } else {
      if (this.hurt > 0) return null;
      this.lives--;
      this.combo = 0;
      this.hurt = 1.6;
      this.vy = 0.3;
    }
    return t.kind;
  }

  #spawn(dt: number): void {
    const rng = this.#rng, { speed } = this, right = this.#width + 0.1;
    if ((this.#next -= dt * speed) < 0) {
      this.#next = rng.range(0.55, 1.25);
      // Thrown up from the deck in an arc.
      this.things.push({ kind: rng.chance(0.045) ? 'tea' : 'simit', x: rng.range(this.#width * 0.62, right), y: 0.84, vx: -rng.range(0.2, 0.36) * speed, vy: -rng.range(0.46, 0.76), spin: rng.range(0, 6), gone: false });
    }
    if ((this.#enemy -= dt) < 0) {
      this.#enemy = rng.range(1.7, 3.4) / speed;
      const kite = rng.chance(0.4);
      this.things.push({ kind: kite ? 'kite' : 'crow', x: right, y: rng.range(0.1, 0.72), vx: -(kite ? 0.26 : 0.46) * speed, vy: kite ? 0 : rng.range(-0.05, 0.05), spin: 0, gone: false });
    }
  }
}
