/** Small filters that work in place on blocks. State lives in the object, so one object serves one signal. */

/** RBJ biquad, transposed direct form II. */
export class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;
  private readonly sr: number;

  constructor(sr: number) {
    this.sr = sr;
  }

  private set(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): this {
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
    return this;
  }

  private angle(freq: number, q: number): [number, number] {
    const w = (2 * Math.PI * Math.min(freq, this.sr * 0.46)) / this.sr;
    return [Math.cos(w), Math.sin(w) / (2 * q)];
  }

  lowpass(freq: number, q = 0.707): this {
    const [c, a] = this.angle(freq, q);
    return this.set((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a);
  }

  highpass(freq: number, q = 0.707): this {
    const [c, a] = this.angle(freq, q);
    return this.set((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a);
  }

  /** Peak gain 1 at `freq`. */
  bandpass(freq: number, q: number): this {
    const [c, a] = this.angle(freq, q);
    return this.set(a, 0, -a, 1 + a, -2 * c, 1 - a);
  }

  peak(freq: number, q: number, db: number): this {
    const [c, a] = this.angle(freq, q);
    const g = 10 ** (db / 40);
    return this.set(1 + a * g, -2 * c, 1 - a * g, 1 + a / g, -2 * c, 1 - a / g);
  }

  highshelf(freq: number, db: number): this {
    const g = 10 ** (db / 40);
    const [c, a] = this.angle(freq, 0.707);
    const s = 2 * Math.sqrt(g) * a;
    return this.set(g * (g + 1 + (g - 1) * c + s), -2 * g * (g - 1 + (g + 1) * c), g * (g + 1 + (g - 1) * c - s), g + 1 - (g - 1) * c + s, 2 * (g - 1 - (g + 1) * c), g + 1 - (g - 1) * c - s);
  }

  tick(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }

  process(x: Float32Array, n = x.length): void {
    const { b0, b1, b2, a1, a2 } = this;
    let { z1, z2 } = this;
    for (let i = 0; i < n; i++) {
      const v = x[i];
      const y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2;
      z2 = b2 * v - a2 * y;
      x[i] = y;
    }
    // Flush denormals: they make a silent filter ten times slower.
    this.z1 = Math.abs(z1) < 1e-15 ? 0 : z1;
    this.z2 = Math.abs(z2) < 1e-15 ? 0 : z2;
  }

  /** Adds `gain` x filtered input to `out` and leaves the input alone. */
  add(x: Float32Array, out: Float32Array, gain: number, n: number): void {
    const { b0, b1, b2, a1, a2 } = this;
    let { z1, z2 } = this;
    for (let i = 0; i < n; i++) {
      const v = x[i];
      const y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2;
      z2 = b2 * v - a2 * y;
      out[i] += y * gain;
    }
    this.z1 = Math.abs(z1) < 1e-15 ? 0 : z1;
    this.z2 = Math.abs(z2) < 1e-15 ? 0 : z2;
  }
}

/** Resonant state-variable low-pass whose cutoff may move every block (Simper's trapezoidal form). */
export class SweepFilter {
  private s1 = 0;
  private s2 = 0;
  private g = 0;
  private readonly sr: number;

  constructor(sr: number) {
    this.sr = sr;
  }

  /** `mode` 0 = low-pass, 1 = band-pass. The cutoff glides inside the block to avoid zipper noise. */
  process(x: Float32Array, from: number, to: number, cutoff: number, q: number, mode: 0 | 1 = 0): void {
    const k = 1 / q;
    const target = Math.tan((Math.PI * Math.min(cutoff, this.sr * 0.45)) / this.sr);
    if (this.g === 0) this.g = target;
    const step = (target - this.g) / Math.max(1, to - from);
    let { s1, s2, g } = this;
    for (let i = from; i < to; i++) {
      g += step;
      const a1 = 1 / (1 + g * (g + k));
      const v3 = x[i] - s2;
      const v1 = a1 * s1 + g * a1 * v3;
      const v2 = s2 + g * v1;
      s1 = 2 * v1 - s1;
      s2 = 2 * v2 - s2;
      x[i] = mode === 0 ? v2 : v1 * k;
    }
    this.g = target;
    this.s1 = Math.abs(s1) < 1e-15 ? 0 : s1;
    this.s2 = Math.abs(s2) < 1e-15 ? 0 : s2;
  }
}
