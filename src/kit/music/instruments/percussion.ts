/** One-shot percussion, every stroke computed from membranes, plates and noise. */
import { Biquad } from '../dsp/filters.ts';
import { Noise } from '../dsp/noise.ts';

interface Tone {
  hz: number;
  gain: number;
  /** Seconds to -60 dB. */
  decay: number;
  /** Starts this many times higher ... */
  drop?: number;
  /** ... and falls within this many seconds. */
  dropTime?: number;
}

interface Hiss {
  hz: number;
  q: number;
  gain: number;
  decay: number;
  type: 'band' | 'high' | 'low';
  attack?: number;
  /** Extra bursts in seconds: hands clapping, jingles rattling. */
  bursts?: readonly number[];
}

interface StrokeSpec {
  tones?: readonly Tone[];
  noise?: readonly Hiss[];
  /** Cymbal and jingle metal: `[Hz, decay, gain]` of six square waves. */
  metal?: readonly [number, number, number];
  drive?: number;
  seconds: number;
  /** Peak after normalising. */
  level: number;
}

const skin = (hz: number, gain: number, decay: number, spread: readonly number[], drop = 1, dropTime = 0.02): Tone[] =>
  spread.map((r, i) => ({ hz: hz * r, gain: gain / (1 + i * 0.8), decay: decay / (1 + i * 0.7), drop, dropTime }));

/** Circular membrane modes. */
const DRUM = [1, 1.59, 2.14, 2.3, 2.65];
/** The goblet drum's loaded skin rings nearly in tune. */
const GOBLET = [1, 2.03, 3.05, 4.1, 5.2];

export const STROKES = {
  // Drum kit
  kick: { tones: [{ hz: 52, gain: 1, decay: 0.42, drop: 3.4, dropTime: 0.022 }, { hz: 98, gain: 0.25, decay: 0.12 }], noise: [{ hz: 3200, q: 0.7, gain: 0.35, decay: 0.012, type: 'band' }], drive: 1.6, seconds: 0.45, level: 1 },
  kickDeep: { tones: [{ hz: 47, gain: 1, decay: 0.75, drop: 4.5, dropTime: 0.03 }], noise: [{ hz: 2500, q: 0.7, gain: 0.2, decay: 0.008, type: 'band' }], drive: 2.4, seconds: 0.7, level: 1 },
  kickSoft: { tones: [{ hz: 56, gain: 1, decay: 0.3, drop: 2, dropTime: 0.02 }, { hz: 112, gain: 0.35, decay: 0.1 }], noise: [{ hz: 900, q: 0.5, gain: 0.25, decay: 0.02, type: 'low' }], seconds: 0.35, level: 0.9 },
  kickLive: { tones: skin(62, 1, 0.34, [1, 1.6, 2.2], 1.8, 0.018), noise: [{ hz: 2600, q: 0.8, gain: 0.3, decay: 0.018, type: 'band' }], drive: 1.3, seconds: 0.4, level: 1 },
  snare: { tones: skin(188, 0.7, 0.16, [1, 1.75], 1.3, 0.012), noise: [{ hz: 1600, q: 0.7, gain: 0.7, decay: 0.2, type: 'high' }, { hz: 4200, q: 0.8, gain: 0.5, decay: 0.12, type: 'band' }], drive: 1.5, seconds: 0.3, level: 0.8 },
  snareLive: { tones: skin(205, 0.9, 0.2, DRUM, 1.15, 0.015), noise: [{ hz: 1200, q: 0.6, gain: 0.6, decay: 0.26, type: 'high' }], drive: 1.2, seconds: 0.36, level: 0.8 },
  snareSoft: { tones: skin(175, 0.8, 0.13, [1, 1.7], 1.1), noise: [{ hz: 2200, q: 0.5, gain: 0.45, decay: 0.16, type: 'band' }], seconds: 0.26, level: 0.6 },
  rim: { tones: [{ hz: 480, gain: 1, decay: 0.05 }, { hz: 1720, gain: 0.8, decay: 0.035 }], noise: [{ hz: 3500, q: 1, gain: 0.3, decay: 0.01, type: 'band' }], seconds: 0.09, level: 0.5 },
  brush: { noise: [{ hz: 3800, q: 0.5, gain: 1, decay: 0.24, type: 'band', attack: 0.03 }], seconds: 0.3, level: 0.3 },
  clap: { noise: [{ hz: 1250, q: 1.1, gain: 1, decay: 0.16, type: 'band', bursts: [0.011, 0.021, 0.029] }, { hz: 3000, q: 0.7, gain: 0.35, decay: 0.09, type: 'band', bursts: [0.011, 0.022] }], seconds: 0.26, level: 0.7 },
  snap: { noise: [{ hz: 2300, q: 2.2, gain: 1, decay: 0.05, type: 'band', bursts: [0.013] }], tones: [{ hz: 1900, gain: 0.3, decay: 0.03 }], seconds: 0.12, level: 0.5 },
  hat: { metal: [7800, 0.05, 1], noise: [{ hz: 8200, q: 0.7, gain: 0.6, decay: 0.045, type: 'high' }], seconds: 0.08, level: 0.35 },
  hatOpen: { metal: [7200, 0.42, 1], noise: [{ hz: 8000, q: 0.7, gain: 0.5, decay: 0.32, type: 'high' }], seconds: 0.45, level: 0.35 },
  shaker: { noise: [{ hz: 6200, q: 0.9, gain: 1, decay: 0.07, type: 'band', attack: 0.018 }], seconds: 0.1, level: 0.25 },
  ride: { metal: [5200, 1.3, 1], tones: [{ hz: 3150, gain: 0.12, decay: 0.5 }], seconds: 1.3, level: 0.3 },
  crash: { metal: [4300, 2.2, 0.8], noise: [{ hz: 5200, q: 0.5, gain: 0.8, decay: 1.7, type: 'high' }], seconds: 2.2, level: 0.5 },
  tomHigh: { tones: skin(168, 1, 0.4, DRUM, 1.35, 0.04), noise: [{ hz: 2200, q: 0.8, gain: 0.15, decay: 0.02, type: 'band' }], seconds: 0.45, level: 0.8 },
  tomLow: { tones: skin(98, 1, 0.55, DRUM, 1.35, 0.05), noise: [{ hz: 1800, q: 0.8, gain: 0.15, decay: 0.02, type: 'band' }], seconds: 0.6, level: 0.9 },
  cowbell: { tones: [{ hz: 562, gain: 1, decay: 0.25 }, { hz: 845, gain: 0.8, decay: 0.2 }, { hz: 1720, gain: 0.25, decay: 0.1 }], drive: 2, seconds: 0.25, level: 0.4 },
  // Hand percussion of the region
  dum: { tones: skin(92, 1, 0.38, GOBLET, 1.45, 0.028), noise: [{ hz: 500, q: 0.6, gain: 0.2, decay: 0.03, type: 'low' }], drive: 1.3, seconds: 0.42, level: 0.95 },
  tek: { tones: [{ hz: 415, gain: 0.8, decay: 0.12 }, { hz: 842, gain: 0.9, decay: 0.1 }, { hz: 1290, gain: 0.6, decay: 0.07 }, { hz: 2510, gain: 0.35, decay: 0.045 }], noise: [{ hz: 4800, q: 0.7, gain: 0.55, decay: 0.022, type: 'band' }], seconds: 0.16, level: 0.7 },
  ka: { tones: [{ hz: 388, gain: 0.7, decay: 0.08 }, { hz: 790, gain: 0.8, decay: 0.07 }, { hz: 1210, gain: 0.4, decay: 0.05 }], noise: [{ hz: 3900, q: 0.7, gain: 0.45, decay: 0.018, type: 'band' }], seconds: 0.11, level: 0.5 },
  slap: { tones: [{ hz: 290, gain: 0.5, decay: 0.05 }, { hz: 930, gain: 0.6, decay: 0.03 }], noise: [{ hz: 2100, q: 0.5, gain: 1, decay: 0.05, type: 'band' }], drive: 1.6, seconds: 0.1, level: 0.75 },
  davul: { tones: skin(58, 1, 0.7, DRUM, 1.35, 0.05), noise: [{ hz: 700, q: 0.5, gain: 0.25, decay: 0.04, type: 'low' }], drive: 1.5, seconds: 0.75, level: 1 },
  stick: { tones: [{ hz: 340, gain: 0.5, decay: 0.07 }, { hz: 1050, gain: 0.5, decay: 0.03 }], noise: [{ hz: 3300, q: 0.7, gain: 0.8, decay: 0.028, type: 'band' }], seconds: 0.1, level: 0.5 },
  bendir: { tones: skin(84, 1, 0.55, DRUM, 1.2, 0.04), noise: [{ hz: 1100, q: 0.7, gain: 0.35, decay: 0.38, type: 'band' }], seconds: 0.6, level: 0.8 },
  bendirRim: { tones: skin(330, 0.8, 0.12, [1, 1.7, 2.6]), noise: [{ hz: 1700, q: 0.7, gain: 0.45, decay: 0.2, type: 'band' }], seconds: 0.25, level: 0.5 },
  jingle: { metal: [8800, 0.16, 1], noise: [{ hz: 9200, q: 0.8, gain: 0.35, decay: 0.09, type: 'high', bursts: [0.014, 0.03] }], seconds: 0.2, level: 0.35 },
  tambourine: { metal: [8200, 0.13, 1], tones: [{ hz: 420, gain: 0.25, decay: 0.05 }], noise: [{ hz: 7600, q: 0.7, gain: 0.5, decay: 0.08, type: 'high', bursts: [0.018] }], seconds: 0.18, level: 0.4 },
  zil: { tones: [{ hz: 3120, gain: 1, decay: 0.7 }, { hz: 4890, gain: 0.7, decay: 0.5 }, { hz: 7450, gain: 0.4, decay: 0.3 }], seconds: 0.6, level: 0.25 },
  spoon: { tones: [{ hz: 1180, gain: 1, decay: 0.045 }, { hz: 2650, gain: 0.6, decay: 0.03 }], noise: [{ hz: 4200, q: 1, gain: 0.3, decay: 0.008, type: 'band' }], seconds: 0.07, level: 0.4 },
  // Small kettle drums of the classical ensemble, an orchestral kettle drum, a dancer's foot
  kudumDum: { tones: skin(118, 1, 0.5, [1, 1.5, 2, 2.44], 1.08, 0.02), noise: [{ hz: 620, q: 0.7, gain: 0.25, decay: 0.03, type: 'low' }], seconds: 0.55, level: 0.8 },
  kudumTek: { tones: skin(236, 0.9, 0.2, [1, 1.5, 2, 2.9], 1.05, 0.01), noise: [{ hz: 2400, q: 0.8, gain: 0.25, decay: 0.018, type: 'band' }], seconds: 0.25, level: 0.55 },
  kettle: { tones: skin(73, 1, 1.5, [1, 1.5, 1.98, 2.44], 1.1, 0.04), noise: [{ hz: 420, q: 0.6, gain: 0.5, decay: 0.08, type: 'low' }], drive: 1.2, seconds: 1.5, level: 0.9 },
  stomp: { tones: skin(68, 0.9, 0.16, [1, 1.4], 1.7, 0.02), noise: [{ hz: 380, q: 0.6, gain: 1, decay: 0.1, type: 'low' }, { hz: 2100, q: 0.8, gain: 0.25, decay: 0.03, type: 'band' }], drive: 1.6, seconds: 0.2, level: 0.9 },
  // Studio effects
  crackle: { noise: [{ hz: 2600, q: 0.6, gain: 1, decay: 0.004, type: 'band' }], seconds: 0.02, level: 0.3 },
  riser: { noise: [{ hz: 5200, q: 0.4, gain: 1, decay: 60, type: 'band', attack: 2.6 }], seconds: 2.7, level: 0.35 },
  boom: { tones: [{ hz: 41, gain: 1, decay: 1.8, drop: 2.6, dropTime: 0.08 }], noise: [{ hz: 300, q: 0.5, gain: 0.5, decay: 0.7, type: 'low' }], drive: 1.5, seconds: 1.8, level: 0.9 },
} satisfies Record<string, StrokeSpec>;

export type Stroke = keyof typeof STROKES;

const METAL = [1, 1.342, 1.505, 1.686, 2.156, 2.503];

export function renderStroke(name: Stroke, variant: number, sr: number): Float32Array {
  const s: StrokeSpec = STROKES[name];
  const out = new Float32Array(Math.floor(sr * s.seconds));
  const noise = new Noise(variant * 6151 + name.length * 97 + 5);
  // Two strokes of a hand never match: a few per cent in pitch, colour and length.
  const wobble = (amount: number): number => 1 + amount * noise.next();
  const pitch = wobble(0.012);
  for (const t of s.tones ?? []) {
    let phase = 0;
    const hz = t.hz * pitch;
    const fall = Math.exp(-6.9 / (t.decay * wobble(0.08) * sr));
    let a = t.gain * wobble(0.12);
    const drop = (t.drop ?? 1) - 1;
    for (let i = 0; i < out.length; i++) {
      phase += (2 * Math.PI * hz * (1 + drop * Math.exp(-i / ((t.dropTime ?? 0.02) * sr)))) / sr;
      out[i] += Math.sin(phase) * a * Math.min(1, i / (sr * 0.0006));
      a *= fall;
    }
  }
  for (const h of s.noise ?? []) {
    const f = new Biquad(sr);
    if (h.type === 'band') f.bandpass(h.hz * wobble(0.05), h.q);
    else if (h.type === 'high') f.highpass(h.hz, h.q);
    else f.lowpass(h.hz, h.q);
    for (const start of [0, ...(h.bursts ?? [])]) {
      const fall = Math.exp(-6.9 / (h.decay * sr));
      let a = h.gain * (start ? 0.75 : 1) * (h.type === 'band' ? 1.6 : 1);
      for (let i = Math.floor(start * sr), k = 0; i < out.length && a > 1e-4; i++, k++) {
        out[i] += f.tick(noise.next()) * a * (h.attack ? Math.min(1, (k / (h.attack * sr)) ** 1.6) : 1);
        a *= fall;
      }
    }
  }
  if (s.metal) {
    const [hz, decay, gain] = s.metal;
    const hp = new Biquad(sr).highpass(hz, 0.8);
    const turns = METAL.map((m) => ((hz / 13) * pitch * m) / sr);
    const phase = new Float64Array(6);
    const fall = Math.exp(-6.9 / (decay * sr));
    let a = gain / 6;
    for (let i = 0; i < out.length; i++) {
      let x = 0;
      for (let k = 0; k < 6; k++) {
        const q = phase[k]! + turns[k]!;
        phase[k] = q >= 1 ? q - 1 : q;
        x += q % 1 < 0.5 ? 1 : -1;
      }
      out[i] += hp.tick(x) * a;
      a *= fall;
    }
  }
  let peak = 1e-6;
  const drive = s.drive ?? 0;
  for (let i = 0; i < out.length; i++) {
    if (drive) out[i] = Math.tanh(out[i] * drive);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const fade = Math.floor(sr * 0.01);
  for (let i = 0; i < out.length; i++) out[i] *= (s.level / peak) * Math.min(1, (out.length - 1 - i) / fade);
  return out;
}
