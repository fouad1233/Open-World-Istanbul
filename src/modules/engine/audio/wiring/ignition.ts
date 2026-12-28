/** Seconds after the door has closed. */
const BELT = 0.5, STARTER = 1.3;
/** Seconds the starter turns until the engine catches; less for somebody in a hurry. */
const CATCHES = 0.8, AT_ONCE = 0.35;

/** Getting in: door, belt, starter, engine, one after the other. Whoever steps on the gas gets the starter at once. */
export class Ignition {
  /** Seconds since the driver sat down; for ever = the engine has been running all the time. */
  #time = Infinity;
  #catches = CATCHES;

  begin(): void {
    this.#time = 0;
    this.#catches = CATCHES;
  }

  /** What begins now. */
  step(dt: number, hurry: boolean): 'belt' | 'starter' | null {
    const from = this.#time;
    this.#time += dt;
    if (from >= STARTER) return null;
    if (hurry) {
      this.#time = STARTER;
      this.#catches = AT_ONCE;
    }
    if (this.#time >= STARTER) return 'starter';
    return from < BELT && this.#time >= BELT ? 'belt' : null;
  }

  /** 1 when the engine has just caught, then less: it revs up once before it settles down. */
  get flare(): number {
    return this.running && this.#time < Infinity ? Math.exp(-(this.#time - STARTER - this.#catches) / 0.4) : 0;
  }

  get running(): boolean {
    return this.#time >= STARTER + this.#catches;
  }
}
