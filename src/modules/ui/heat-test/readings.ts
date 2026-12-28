/** What is asked of the game at every picture. */
export interface Glance {
  /** Milliseconds of the card and of the processor for one picture; 0 = unknown. */
  card: number;
  cpu: number;
  /** Size of the scene before it is enlarged. */
  pixels: readonly [number, number];
  level: string;
  /** Pictures per second the game wants. */
  target: number;
  calls: number;
  /** 0..100, undefined where the browser does not tell. */
  battery: number | undefined;
  charging: boolean;
  pressure: string | undefined;
  heat: string;
}

/** Ten seconds of the ride. */
export interface Row extends Glance {
  /** Seconds since the start at the end of the row. */
  at: number;
  /** Pictures per second: mean, and in the slowest twentieth. */
  fps: number;
  worst: number;
}

/** Collects pictures into rows. Time in which nobody looks does not count. */
export class Readings {
  readonly rows: Row[] = [];
  /** Seconds measured so far. */
  seconds = 0;
  readonly #every: number;
  readonly #spans: number[] = [];
  #time = 0;
  #card = 0;
  #cpu = 0;
  #last = -1;

  constructor(every: number) {
    this.#every = every;
  }

  /** The window lost the focus or the game waits: the next picture starts anew. */
  pause(): void {
    this.#last = -1;
  }

  /** One picture; `now` in milliseconds. */
  frame(now: number, glance: Glance): void {
    const span = now - this.#last, first = this.#last < 0;
    this.#last = now;
    if (first) return;
    this.#spans.push(span);
    this.#time += span / 1000;
    this.seconds += span / 1000;
    this.#card += glance.card;
    this.#cpu += glance.cpu;
    if (this.#time < this.#every) return;
    const n = this.#spans.length, slowest = this.#spans.sort((a, b) => b - a).slice(0, Math.max(1, Math.round(n / 20)));
    this.rows.push({
      ...glance, at: this.seconds, fps: n / this.#time, worst: (1000 * slowest.length) / slowest.reduce((a, b) => a + b, 0), card: this.#card / n, cpu: this.#cpu / n,
    });
    this.#spans.length = this.#time = this.#card = this.#cpu = 0;
  }
}
