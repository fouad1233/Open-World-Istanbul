/** Room, echo and pedals. Everything processes blocks and keeps its own memory. */
import { Biquad, SweepFilter } from './filters.ts';

const pow2 = (n: number): number => 2 ** Math.ceil(Math.log2(n));

/** Eight-line feedback network with damping: dense, no metallic ring, cheap. Adds to the output. */
export class Reverb {
  private readonly lines: Float32Array[];
  private readonly len: number[];
  private readonly gain: number[];
  private readonly low = new Float32Array(8);
  private readonly pre: Float32Array;
  private readonly preLen: number;
  /** Two short all-passes smear the attack before it enters the lines, as a steel plate does. */
  private readonly smear = [new Float32Array(1024), new Float32Array(1024)] as const;
  private readonly smearLen: readonly [number, number];
  /** First echoes from the walls, different for each ear: they place an instrument in a room and make it wide. */
  private readonly walls: readonly number[];
  private pos = 0;
  private readonly damp: number;
  private quiet = 0;
  private readonly tail: number;

  /** `seconds` = time to -60 dB, `size` scales the echo spacing, `tone` 0 dark .. 1 bright. */
  constructor(sr: number, opts: { seconds: number; size?: number; tone?: number; preDelay?: number }) {
    const size = opts.size ?? 1;
    const ms = [29.7, 34.1, 37.9, 42.3, 47.1, 53.3, 59.9, 67.7];
    this.len = ms.map((m) => Math.round((m * size * sr) / 1000) | 1);
    this.lines = this.len.map((l) => new Float32Array(pow2(l + 1)));
    this.gain = this.len.map((l) => 10 ** ((-3 * l) / sr / opts.seconds));
    this.damp = 0.12 + 0.62 * (1 - (opts.tone ?? 0.5));
    this.preLen = Math.max(1, Math.round((opts.preDelay ?? 0.018) * sr));
    this.smearLen = [Math.min(1023, Math.round(sr * 0.0047)), Math.min(1023, Math.round(sr * 0.0131))];
    this.walls = [7.3, 13.1, 21.7, 9.1, 15.9, 24.3].map((m) => Math.round((m * Math.min(1.3, size) * sr) / 1000));
    this.pre = new Float32Array(pow2(Math.max(this.preLen, ...this.walls) + 1));
    this.tail = Math.round(opts.seconds * sr);
  }

  process(input: Float32Array, l: Float32Array, r: Float32Array, n: number): void {
    let loud = false;
    for (let i = 0; i < n; i += 16) if (Math.abs(input[i]) > 1e-6) loud = true;
    this.quiet = loud ? 0 : this.quiet + n;
    if (this.quiet > this.tail) return;
    const { lines, len, gain, low, pre, damp } = this;
    const [d0, d1, d2, d3, d4, d5, d6, d7] = lines;
    const [n0, n1, n2, n3, n4, n5, n6, n7] = len;
    const [g0, g1, g2, g3, g4, g5, g6, g7] = gain;
    let [s0, s1, s2, s3, s4, s5, s6, s7] = low;
    let p = this.pos;
    const [q0, q1] = this.smear;
    const [z0, z1] = this.smearLen;
    const [w0, w1, w2, w3, w4, w5] = this.walls as [number, number, number, number, number, number];
    const u = 1 - damp;
    const pm = pre.length - 1;
    const m0 = d0.length - 1, m1 = d1.length - 1, m2 = d2.length - 1, m3 = d3.length - 1;
    const m4 = d4.length - 1, m5 = d5.length - 1, m6 = d6.length - 1, m7 = d7.length - 1;
    for (let i = 0; i < n; i++, p++) {
      pre[p & pm] = input[i];
      let x = pre[(p - this.preLen) & pm] * 0.55 + 1e-18;
      const e0 = q0[(p - z0) & 1023] - 0.6 * x;
      q0[p & 1023] = x + 0.6 * e0;
      x = q1[(p - z1) & 1023] - 0.55 * e0;
      q1[p & 1023] = e0 + 0.55 * x;
      l[i] += 0.3 * pre[(p - w0) & pm] - 0.24 * pre[(p - w1) & pm] + 0.17 * pre[(p - w2) & pm];
      r[i] += 0.27 * pre[(p - w3) & pm] + 0.22 * pre[(p - w4) & pm] - 0.16 * pre[(p - w5) & pm];
      s0 = u * d0[(p - n0) & m0] * g0 + damp * s0;
      s1 = u * d1[(p - n1) & m1] * g1 + damp * s1;
      s2 = u * d2[(p - n2) & m2] * g2 + damp * s2;
      s3 = u * d3[(p - n3) & m3] * g3 + damp * s3;
      s4 = u * d4[(p - n4) & m4] * g4 + damp * s4;
      s5 = u * d5[(p - n5) & m5] * g5 + damp * s5;
      s6 = u * d6[(p - n6) & m6] * g6 + damp * s6;
      s7 = u * d7[(p - n7) & m7] * g7 + damp * s7;
      l[i] += s0 - s2 + s4 - s6;
      r[i] += s1 - s3 + s5 - s7;
      // Hadamard matrix by butterflies, scaled by 1/sqrt(8).
      const a0 = s0 + s1, a1 = s0 - s1, a2 = s2 + s3, a3 = s2 - s3, a4 = s4 + s5, a5 = s4 - s5, a6 = s6 + s7, a7 = s6 - s7;
      const b0 = a0 + a2, b1 = a1 + a3, b2 = a0 - a2, b3 = a1 - a3, b4 = a4 + a6, b5 = a5 + a7, b6 = a4 - a6, b7 = a5 - a7;
      const h = 0.35355339;
      d0[p & m0] = x + h * (b0 + b4);
      d1[p & m1] = x + h * (b1 + b5);
      d2[p & m2] = h * (b2 + b6) - x;
      d3[p & m3] = x + h * (b3 + b7);
      d4[p & m4] = h * (b0 - b4) - x;
      d5[p & m5] = x + h * (b1 - b5);
      d6[p & m6] = h * (b2 - b6) - x;
      d7[p & m7] = x + h * (b3 - b7);
    }
    this.pos = p;
    low[0] = s0;
    low[1] = s1;
    low[2] = s2;
    low[3] = s3;
    low[4] = s4;
    low[5] = s5;
    low[6] = s6;
    low[7] = s7;
  }
}

/** Ping-pong echo with tape-like loss. Adds to the output. */
export class Echo {
  private readonly l: Float32Array;
  private readonly r: Float32Array;
  private pos = 0;
  private readonly len: number;
  private readonly feedback: number;
  private readonly tone: number;
  private readonly low: number;
  private zl = 0;
  private zr = 0;
  private hl = 0;
  private hr = 0;

  constructor(sr: number, opts: { seconds: number; feedback?: number; tone?: number }) {
    this.len = Math.max(1, Math.round(opts.seconds * sr));
    this.l = new Float32Array(pow2(this.len + 1));
    this.r = new Float32Array(this.l.length);
    this.feedback = opts.feedback ?? 0.4;
    this.tone = 1 - Math.exp((-2 * Math.PI * (opts.tone ?? 3000)) / sr);
    this.low = 1 - Math.exp((-2 * Math.PI * 180) / sr);
  }

  process(input: Float32Array, outL: Float32Array, outR: Float32Array, n: number): void {
    const { l, r, len, feedback, tone, low } = this;
    const mask = l.length - 1;
    let { pos, zl, zr, hl, hr } = this;
    for (let i = 0; i < n; i++, pos++) {
      zl += tone * (l[(pos - len) & mask] - zl) + 1e-18;
      zr += tone * (r[(pos - len) & mask] - zr) + 1e-18;
      hl += low * (zl - hl);
      hr += low * (zr - hr);
      const a = zl - hl;
      const b = zr - hr;
      l[pos & mask] = input[i] + b * feedback;
      r[pos & mask] = a * feedback;
      outL[i] += a;
      outR[i] += b;
    }
    this.pos = pos;
    this.zl = zl;
    this.zr = zr;
    this.hl = hl;
    this.hr = hr;
  }
}

/** Turns a mono signal into a wide one with two moving delays: chorus, string ensemble, rotary speaker, tape wow. */
export class Ensemble {
  private readonly buf: Float32Array;
  private pos = 0;
  private phase = 0;
  private readonly sr: number;
  private readonly opts: { rate: number; depth: number; mix: number; tremolo: number };

  /** `depth` in milliseconds; `tremolo` 0..1 swings the level left and right in time with the delay. */
  constructor(sr: number, opts: { rate: number; depth: number; mix?: number; tremolo?: number }) {
    this.sr = sr;
    this.buf = new Float32Array(pow2(sr * 0.05));
    this.opts = { mix: 0.5, tremolo: 0, ...opts };
  }

  /** Reads `l`, writes `l` and `r`. */
  process(l: Float32Array, r: Float32Array, n: number): void {
    const { buf, sr } = this;
    const mask = buf.length - 1;
    const { rate, depth, mix, tremolo } = this.opts;
    const base = (4 + depth) * 0.001 * sr;
    const swing = depth * 0.001 * sr;
    const at = (ph: number): number => base + swing * (0.75 * Math.sin(ph) + 0.25 * Math.sin(ph * 5.3 + 1));
    let da = at(this.phase);
    let db = at(this.phase + 2.1);
    let ta = 1 - tremolo * (0.5 + 0.5 * Math.sin(this.phase * 6.7));
    let tb = 1 - tremolo * (0.5 - 0.5 * Math.sin(this.phase * 6.7));
    this.phase += (2 * Math.PI * rate * n) / sr;
    const sa = (at(this.phase) - da) / n;
    const sb = (at(this.phase + 2.1) - db) / n;
    const ua = (1 - tremolo * (0.5 + 0.5 * Math.sin(this.phase * 6.7)) - ta) / n;
    const ub = (1 - tremolo * (0.5 - 0.5 * Math.sin(this.phase * 6.7)) - tb) / n;
    let p = this.pos;
    for (let i = 0; i < n; i++, p++) {
      const x = l[i];
      buf[p & mask] = x;
      const ia = da | 0;
      const fa = da - ia;
      const ib = db | 0;
      const fb = db - ib;
      const a = buf[(p - ia) & mask] * (1 - fa) + buf[(p - ia - 1) & mask] * fa;
      const b = buf[(p - ib) & mask] * (1 - fb) + buf[(p - ib - 1) & mask] * fb;
      l[i] = (x * (1 - mix) + a * mix) * ta;
      r[i] = (x * (1 - mix) + b * mix) * tb;
      da += sa;
      db += sb;
      ta += ua;
      tb += ub;
    }
    this.pos = p;
  }
}

/** Slow six-stage phaser of the seventies. */
export class Phaser {
  private readonly z = new Float32Array(6);
  private last = 0;
  private phase = 0;
  private readonly sr: number;
  private readonly rate: number;
  private readonly depth: number;

  constructor(sr: number, rate: number, depth: number) {
    this.sr = sr;
    this.rate = rate;
    this.depth = depth;
  }

  process(x: Float32Array, n: number): void {
    const f = 300 * 2 ** (1.6 + 1.6 * Math.sin(this.phase));
    this.phase += (2 * Math.PI * this.rate * n) / this.sr;
    const t = Math.tan((Math.PI * f) / this.sr);
    const c = (t - 1) / (t + 1);
    const z = this.z;
    let last = this.last;
    for (let i = 0; i < n; i++) {
      let v = x[i] + last * 0.45;
      for (let k = 0; k < 6; k++) {
        const y = c * v + z[k];
        z[k] = v - c * y;
        v = y;
      }
      last = v;
      x[i] = x[i] * (1 - this.depth * 0.5) + v * this.depth * 0.5;
    }
    this.last = Math.abs(last) < 1e-15 ? 0 : last;
  }
}

/** Valve amplifier: tightened lows, soft asymmetric clipping at twice the rate, speaker cabinet. */
export class Amp {
  private readonly pre: Biquad;
  private readonly mid: Biquad;
  private readonly cabHigh: Biquad;
  private readonly cabLow: Biquad;
  private readonly cabPeak: Biquad;
  private last = 0;
  private dc = 0;
  private readonly drive: number;
  private readonly level: number;

  /** `drive` 1 = clean and warm, 8 = crunch, 40 = fuzz. */
  constructor(sr: number, opts: { drive: number; tone?: number }) {
    this.drive = opts.drive;
// Makes up for the gain of a typical signal, so that the pedal changes the colour and not the loudness.
    const typical = opts.drive * 0.2;
    this.level = (0.125 * Math.sqrt(1 + typical * typical)) / typical;
    this.pre = new Biquad(sr).highpass(opts.drive > 6 ? 170 : 70);
    this.mid = new Biquad(sr).peak(900, 0.7, opts.drive > 6 ? 5 : 1);
    this.cabHigh = new Biquad(sr).lowpass(opts.tone ?? 4500, 0.8);
    this.cabLow = new Biquad(sr).highpass(85, 0.8);
    this.cabPeak = new Biquad(sr).peak(2300, 1.1, 4);
  }

  process(x: Float32Array, n: number): void {
    this.pre.process(x, n);
    this.mid.process(x, n);
    const { drive, level } = this;
    const clip = (v: number): number => {
      const u = v * drive + 0.12;
      return u / Math.sqrt(1 + u * u);
    };
    let { last, dc } = this;
    for (let i = 0; i < n; i++) {
      const y = 0.5 * (clip(0.5 * (last + x[i])) + clip(x[i]));
      last = x[i];
      dc += 0.0008 * (y - dc);
      x[i] = (y - dc) * level;
    }
    this.last = last;
    this.dc = dc;
    this.cabHigh.process(x, n);
    this.cabLow.process(x, n);
    this.cabPeak.process(x, n);
  }
}

/** Wah pedal: a band-pass that follows the playing (`follow`) or rocks at `rate` Hz. */
export class Wah {
  private readonly svf: SweepFilter;
  private env = 0;
  private phase = 0;
  private readonly dry: Float32Array;
  private readonly sr: number;
  private readonly rate: number;

  constructor(sr: number, rate: number, block: number) {
    this.sr = sr;
    this.svf = new SweepFilter(sr);
    this.rate = rate;
    this.dry = new Float32Array(block);
  }

  process(x: Float32Array, n: number): void {
    let peak = 0;
    for (let i = 0; i < n; i++) {
      this.dry[i] = x[i];
      peak = Math.max(peak, Math.abs(x[i]));
    }
    this.env += (peak - this.env) * (peak > this.env ? 0.35 : 0.03);
    this.phase += (2 * Math.PI * this.rate * n) / this.sr;
    const open = this.rate > 0 ? 0.5 + 0.5 * Math.sin(this.phase) : Math.min(1, this.env * 2.5);
    this.svf.process(x, 0, n, 380 * 2 ** (2.3 * open), 3.2, 1);
    for (let i = 0; i < n; i++) x[i] = x[i] * 2 + this.dry[i] * 0.12;
  }
}
