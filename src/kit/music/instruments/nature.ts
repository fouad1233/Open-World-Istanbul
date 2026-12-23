/** Water at a quay: slow swells of dark noise with foam on top. A note switches it on for its length. */
import { SweepFilter } from '../dsp/filters.ts';
import { Noise } from '../dsp/noise.ts';
import { BLOCK, type Instrument, type Note } from './types.ts';

export class SeaBed implements Instrument {
  readonly stereo = true;
  private left = 0;
  private level = 0;
  private target = 0;
  private time = 0;
  private readonly noise = new Noise(4242);
  private readonly low: SweepFilter[];
  private readonly buf = new Float32Array(BLOCK);
  private readonly sr: number;

  constructor(sr: number) {
    this.sr = sr;
    this.low = [new SweepFilter(sr), new SweepFilter(sr)];
  }

  noteOn(note: Note): void {
    this.left = Math.max(this.left, note.d * this.sr);
    this.target = note.v;
  }

  process(l: Float32Array, r: Float32Array, n: number): boolean {
    if (this.left <= 0 && this.level < 0.0005) return false;
    this.left -= n;
    const goal = this.left > 0 ? this.target : 0;
    this.time += n / this.sr;
    for (const [side, out] of [l, r].entries()) {
      const t = this.time + side * 2.3;
      const swell = 0.5 + 0.5 * Math.sin(t * 0.55 + Math.sin(t * 0.13) * 2);
      const foam = swell ** 3;
      for (let i = 0; i < n; i++) this.buf[i] = this.noise.next();
      this.low[side]!.process(this.buf, 0, n, 260 + 1500 * foam, 0.7);
      const g = this.level * (0.25 + 0.75 * swell) * 0.5;
      for (let i = 0; i < n; i++) out[i] += this.buf[i] * g;
    }
    this.level += (goal - this.level) * (1 - Math.exp(-n / (this.sr * 1.5)));
    return true;
  }
}
