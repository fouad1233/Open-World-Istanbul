export type FilterKind = 'low' | 'high' | 'band' | 'peak' | 'notch';
/** `[kind, hertz, q, gainDb]`; the gain is used by `peak` only. */
export type FilterSpec = readonly [kind: FilterKind, hz: number, q?: number, gainDb?: number];

/** Second-order filter (RBJ cookbook). `band` has 0 dB at its centre. */
export class Biquad {
  #b0 = 1; #b1 = 0; #b2 = 0; #a1 = 0; #a2 = 0;
  #x1 = 0; #x2 = 0; #y1 = 0; #y2 = 0;
  readonly #rate: number;

  constructor(rate: number, spec: FilterSpec) {
    this.#rate = rate;
    this.set(spec[0], spec[1], spec[2], spec[3]);
  }

  set(kind: FilterKind, hz: number, q = Math.SQRT1_2, gainDb = 0): void {
    const w = 2 * Math.PI * Math.min(Math.max(hz, 1), this.#rate * 0.47) / this.#rate;
    const cos = Math.cos(w), alpha = Math.sin(w) / (2 * q);
    let a0 = 1 + alpha, b0 = 1, b1 = -2 * cos, b2 = 1, a2 = 1 - alpha;
    if (kind === 'low') {
      b1 = 1 - cos;
      b0 = b2 = b1 / 2;
    } else if (kind === 'high') {
      b1 = -(1 + cos);
      b0 = b2 = -b1 / 2;
    } else if (kind === 'band') {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
    } else if (kind === 'peak') {
      const a = 10 ** (gainDb / 40);
      b0 = 1 + alpha * a;
      b2 = 1 - alpha * a;
      a0 = 1 + alpha / a;
      a2 = 1 - alpha / a;
    }
    this.#b0 = b0 / a0;
    this.#b1 = b1 / a0;
    this.#b2 = b2 / a0;
    this.#a1 = (-2 * cos) / a0;
    this.#a2 = a2 / a0;
  }

  tick(x: number): number {
    const y = this.#b0 * x + this.#b1 * this.#x1 + this.#b2 * this.#x2 - this.#a1 * this.#y1 - this.#a2 * this.#y2;
    this.#x2 = this.#x1;
    this.#x1 = x;
    this.#y2 = this.#y1;
    this.#y1 = y;
    return y;
  }
}

/** Filters in place. A periodic signal is run through twice, so the result is exactly periodic again: no loop seam. */
export function filter(data: Float32Array, rate: number, specs: readonly FilterSpec[], periodic = false): Float32Array {
  for (const spec of specs) {
    const f = new Biquad(rate, spec);
    if (periodic) for (let i = 0; i < data.length; i++) f.tick(data[i]!);
    for (let i = 0; i < data.length; i++) data[i] = f.tick(data[i]!);
  }
  return data;
}
