/** Station = programme + players + programme bus. Pure computation: runs in a worker, in Node and in tests. */
import { Ensemble } from '../dsp/effects.ts';
import { Biquad } from '../dsp/filters.ts';
import { Compressor, Limiter } from '../dsp/dynamics.ts';
import { BLOCK } from '../instruments/types.ts';
import { ScorePlayer } from './score-player.ts';
import { Programme, type StationProgram } from './programme.ts';

export class StationRenderer {
  readonly programme: Programme;
  private players: ScorePlayer[] = [];
  /** Samples since the start of the programme. */
  private pos = 0;
  private next = 0;
  private readonly compressor: Compressor;
  private readonly limiter: Limiter;
  private readonly wow: Ensemble | null;
  /** The same filters for the left and the right channel. */
  private readonly colour: ReadonlyArray<readonly [Biquad, Biquad]>;
  private readonly width: number;
  private readonly gain: number;
  private readonly warmth: number;
  private readonly sr: number;

  constructor(program: StationProgram, seed: number, sr: number) {
    this.sr = sr;
    this.programme = new Programme(program, seed);
    this.compressor = new Compressor(sr, { threshold: -17, ratio: 1.9 });
    this.limiter = new Limiter(sr);
    const { wow, lowpass, warmth = 0, air, body, width = 1.25 } = program.master ?? {};
    const pair = (set: (b: Biquad) => Biquad): readonly [Biquad, Biquad] => [set(new Biquad(sr)), set(new Biquad(sr))];
    this.wow = wow ? new Ensemble(sr, { rate: 0.45, depth: wow, mix: 1 }) : null;
    this.colour = [
      // Nothing useful lives below 28 Hz.
      pair((b) => b.highpass(28)), ...(body ? [pair((b) => b.peak(350, 0.8, body))] : []), ...(air ? [pair((b) => b.highshelf(4500, air))] : []), ...(lowpass ? [pair((b) => b.lowpass(lowpass))] : []),
    ];
    this.width = width;
    this.gain = 10 ** (program.gain / 20);
    this.warmth = warmth;
  }

  get time(): number {
    return this.pos / this.sr;
  }

  /** Jumps to a second of the programme. */
  seek(time: number): void {
    this.pos = Math.max(0, Math.round((time * this.sr) / BLOCK)) * BLOCK;
    const item = this.programme.at(this.time);
    this.players = [];
    if (this.time < item.start + item.seconds) this.players.push(new ScorePlayer(item.build(), this.sr, Math.max(0, this.time - item.start)));
    this.next = item.index + 1;
  }

  /** The recording that starts at this second is replaced; call `seek` afterwards. */
  lose(start: number): void {
    this.programme.compose(start);
  }

  /** Fills both channels; their length must be a multiple of `BLOCK`. */
  render(l: Float32Array, r: Float32Array): void {
    for (let i = 0; i < l.length; i += BLOCK) this.block(l.subarray(i, i + BLOCK), r.subarray(i, i + BLOCK));
  }

  private block(l: Float32Array, r: Float32Array): void {
    l.fill(0);
    r.fill(0);
    if (!this.next) this.seek(this.time);
    const coming = this.programme.item(this.next);
    if (this.time + BLOCK / this.sr > coming.start) {
      this.players.push(new ScorePlayer(coming.build(), this.sr));
      this.next++;
    }
    for (const p of this.players) p.process(l, r);
    if (this.players.some((p) => p.done)) this.players = this.players.filter((p) => !p.done);
    if (this.wow) stereoWow(this.wow, l, r);
    const { gain, warmth } = this;
    const near = gain * (0.5 + 0.5 * this.width);
    const far = gain * (0.5 - 0.5 * this.width);
    for (let i = 0; i < BLOCK; i++) {
      const a = l[i];
      l[i] = a * near + r[i] * far;
      r[i] = r[i] * near + a * far;
    }
    for (const [a, b] of this.colour) {
      a.process(l);
      b.process(r);
    }
    this.compressor.process(l, r, BLOCK);
    if (warmth) {
      for (let i = 0; i < BLOCK; i++) {
        l[i] = l[i] * (1 - warmth) + warmth * Math.tanh(l[i] * 1.6) * 0.75;
        r[i] = r[i] * (1 - warmth) + warmth * Math.tanh(r[i] * 1.6) * 0.75;
      }
    }
    this.limiter.process(l, r, BLOCK);
    this.pos += BLOCK;
  }
}

const mid = new Float32Array(BLOCK);
const side = new Float32Array(BLOCK);
/** Second output of the effect. */
const unused = new Float32Array(BLOCK);

/** Tape speed error on the middle of the picture. Both channels get the same delay, otherwise mono speakers would cancel. */
function stereoWow(wow: Ensemble, l: Float32Array, r: Float32Array): void {
  for (let i = 0; i < BLOCK; i++) {
    mid[i] = (l[i] + r[i]) * 0.5;
    side[i] = (l[i] - r[i]) * 0.5;
  }
  wow.process(mid, unused, BLOCK);
  for (let i = 0; i < BLOCK; i++) {
    l[i] = mid[i] + side[i];
    r[i] = mid[i] - side[i];
  }
}
