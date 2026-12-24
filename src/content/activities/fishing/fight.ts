/** The fight on the line: reel while the fish rests, give line while it runs. No picture, no random numbers of its own. */
export class Fight {
  /** 0..1; 1 = the line breaks, 0 for too long = the hook falls out. */
  tension = 0.35;
  /** Metres of line still out. */
  line: number;
  /** The fish is running away right now. */
  running = false;
  state: 'on' | 'landed' | 'snapped' | 'lost' = 'on';
  readonly #start: number;
  readonly #pull: number;
  readonly #next: () => number;
  #wait = 1.2;
  #slack = 0;

  constructor(pull: number, line: number, next: () => number) {
    this.#pull = pull;
    this.line = this.#start = line;
    this.#next = next;
  }

  /** Share of the way that is done. */
  get progress(): number {
    return Math.max(0, Math.min(1, 1 - this.line / this.#start));
  }

  update(dt: number, reeling: boolean): void {
    if (this.state !== 'on') return;
    if ((this.#wait -= dt) <= 0) {
      this.running = !this.running;
      this.#wait = this.running ? 0.5 + this.#next() * (0.6 + this.#pull * 1.1) : 0.9 + this.#next() * (2.2 - this.#pull * 1.1);
    }
    const p = this.#pull, up = reeling ? (this.running ? 0.55 + p * 0.95 : 0.08 + p * 0.16) : this.running ? 0.05 + p * 0.12 : -0.55;
    this.tension = Math.max(0, this.tension + up * dt);
    if (reeling) this.line -= dt * (this.running ? 0.5 : 3 - p * 1.1);
    else if (this.running) this.line = Math.min(this.#start * 1.3, this.line + dt * (0.3 + p));
    this.#slack = this.tension <= 0.02 ? this.#slack + dt : 0;
    if (this.tension >= 1) this.state = 'snapped';
    else if (this.line <= 0) this.state = 'landed';
    else if (this.#slack > 1.6) this.state = 'lost';
  }
}
