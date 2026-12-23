/** Programme bus: gentle compression, then a look-ahead limiter that never lets a peak through. */
import { Biquad } from './filters.ts';

export class Compressor {
  private env = 0;
  private readonly attack: number;
  private readonly release: number;
  private readonly threshold: number;
  private readonly slope: number;
  private readonly key: Biquad;
  private gain = 1;

  /** `threshold` in dBFS of the mean level. The key signal is high-passed so that the bass drum
   * does not pump, and read every fourth sample. */
  constructor(sr: number, opts: { threshold: number; ratio: number; attack?: number; release?: number }) {
    this.attack = 1 - Math.exp(-1 / (((opts.attack ?? 0.012) * sr) / 4));
    this.release = 1 - Math.exp(-1 / (((opts.release ?? 0.2) * sr) / 4));
    this.threshold = 10 ** (opts.threshold / 10);
    this.slope = (1 / opts.ratio - 1) / 2;
    this.key = new Biquad(sr / 4).highpass(110);
  }

  process(l: Float32Array, r: Float32Array, n: number): void {
    let { env, gain } = this;
    for (let i = 0; i < n; i += 4) {
      const k = this.key.tick((l[i] + r[i]) * 0.5 + 1e-12);
      const p = k * k * 2;
      env += (p > env ? this.attack : this.release) * (p - env);
      const want = env > this.threshold ? (env / this.threshold) ** this.slope : 1;
      const step = (want - gain) * 0.25;
      for (let j = i; j < i + 4; j++) {
        gain += step;
        l[j] *= gain;
        r[j] *= gain;
      }
    }
    this.env = env;
    this.gain = gain;
  }
}

export class Limiter {
  private readonly dl: Float32Array;
  private readonly dr: Float32Array;
  private readonly look: number;
  private readonly ceiling: number;
  private pos = 0;
  private gain = 1;
  private hold = 0;
  private target = 1;
  private readonly release: number;
  private readonly attack: number;

  constructor(sr: number, ceilingDb = -1.2) {
    this.look = Math.round(sr * 0.004);
    this.dl = new Float32Array(this.look);
    this.dr = new Float32Array(this.look);
    this.ceiling = 10 ** (ceilingDb / 20);
    this.release = 1 - Math.exp(-1 / (0.09 * sr));
    this.attack = 1 - Math.exp(-5 / this.look);
  }

  process(l: Float32Array, r: Float32Array, n: number): void {
    const { dl, dr, look, ceiling, attack, release } = this;
    let { pos, gain, hold, target } = this;
    for (let i = 0; i < n; i++) {
      const peak = Math.max(Math.abs(l[i]), Math.abs(r[i]));
      const want = peak > ceiling ? ceiling / peak : 1;
      if (want <= target) {
        target = want;
        hold = look * 2;
      } else if (hold > 0) hold--;
      else target = want;
      gain += (target < gain ? attack : release) * (target - gain);
      const a = dl[pos] * gain;
      const b = dr[pos] * gain;
      dl[pos] = l[i];
      dr[pos] = r[i];
      // The exponential attack leaves under 1 % above the ceiling; the clamp takes that.
      l[i] = a > ceiling ? ceiling : a < -ceiling ? -ceiling : a;
      r[i] = b > ceiling ? ceiling : b < -ceiling ? -ceiling : b;
      pos = pos + 1 === look ? 0 : pos + 1;
    }
    this.pos = pos;
    this.gain = gain;
    this.hold = hold;
    this.target = target;
  }
}
