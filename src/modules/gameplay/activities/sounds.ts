import type { AudioService, SynthFactory } from '@contracts';
import type { ActivityNote } from '@contracts/ext/activities.ts';

type Blow = (ctx: AudioContext, out: AudioNode, at: number, k: number) => number;

function noise(ctx: AudioContext, seconds: number): AudioBufferSourceNode {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate), d = buffer.getChannelData(0);
  let s = 1234567;
  for (let i = 0; i < d.length; i++) d[i] = ((s = (s * 16807) % 2147483647) / 1073741823.5) - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  return src;
}

function burst(ctx: AudioContext, out: AudioNode, at: number, o: { type: BiquadFilterType; hz: number; q?: number; gain: number; seconds: number }): void {
  const src = noise(ctx, o.seconds + 0.02), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = o.type;
  f.frequency.value = o.hz;
  f.Q.value = o.q ?? 1;
  g.gain.setValueAtTime(o.gain, at);
  g.gain.exponentialRampToValueAtTime(0.0008, at + o.seconds);
  src.connect(f).connect(g).connect(out);
  src.start(at);
}

function tone(ctx: AudioContext, out: AudioNode, at: number, o: { type?: OscillatorType; hz: number; to?: number; gain: number; seconds: number; attack?: number }): void {
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.hz, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + o.seconds);
  g.gain.setValueAtTime(0.0008, at);
  g.gain.exponentialRampToValueAtTime(o.gain, at + (o.attack ?? 0.003));
  g.gain.exponentialRampToValueAtTime(0.0008, at + o.seconds);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + o.seconds + 0.02);
}

/** One sound each: builds its nodes and answers with its length. `k` = playback rate, used as pitch. */
const BLOWS: Record<string, Blow> = {
  /** A backgammon piece on walnut. */
  clack: (c, o, t, k) => (tone(c, o, t, { hz: 1450 * k, to: 900 * k, gain: 0.5, seconds: 0.045 }), tone(c, o, t, { hz: 320 * k, gain: 0.45, seconds: 0.08 }), burst(c, o, t, { type: 'bandpass', hz: 2600 * k, gain: 0.5, seconds: 0.025 }), 0.12),
  dice: (c, o, t, k) => {
    for (const [i, at] of [0, 0.07, 0.12, 0.2, 0.26, 0.35, 0.39, 0.47].entries()) burst(c, o, t + at, { type: 'bandpass', hz: (2100 + (i % 3) * 700) * k, q: 5, gain: 0.8 - i * 0.07, seconds: 0.03 });
    return 0.6;
  },
  tile: (c, o, t, k) => (burst(c, o, t, { type: 'bandpass', hz: 3600 * k, q: 4, gain: 0.7, seconds: 0.03 }), tone(c, o, t, { hz: 2100 * k, gain: 0.25, seconds: 0.05 }), 0.1),
  pop: (c, o, t) => (burst(c, o, t, { type: 'lowpass', hz: 5200, gain: 1, seconds: 0.09 }), tone(c, o, t, { hz: 420, to: 90, gain: 0.7, seconds: 0.09 }), 0.15),
  reel: (c, o, t, k) => (burst(c, o, t, { type: 'bandpass', hz: 3200 * k, q: 6, gain: 0.4, seconds: 0.018 }), 0.05),
  ball: (c, o, t, k) => (tone(c, o, t, { hz: 190 * k, to: 75 * k, gain: 0.9, seconds: 0.13 }), burst(c, o, t, { type: 'lowpass', hz: 1400, gain: 0.5, seconds: 0.05 }), 0.2),
  rim: (c, o, t) => (tone(c, o, t, { type: 'triangle', hz: 620, gain: 0.4, seconds: 0.35 }), tone(c, o, t, { hz: 1370, gain: 0.25, seconds: 0.22 }), 0.4),
  swish: (c, o, t) => (burst(c, o, t, { type: 'highpass', hz: 2600, gain: 0.5, seconds: 0.22 }), 0.25),
  brush: (c, o, t, k) => (burst(c, o, t, { type: 'bandpass', hz: 1900 * k, q: 0.8, gain: 0.45, seconds: 0.16 }), 0.2),
  ding: (c, o, t, k) => (tone(c, o, t, { hz: 1568 * k, gain: 0.4, seconds: 0.7 }), tone(c, o, t, { hz: 3140 * k, gain: 0.16, seconds: 0.4 }), 0.8),
  /** Glass beads touching: the voice of a nazar. */
  chime: (c, o, t, k) => {
    for (const [i, hz] of [2093, 2637, 3136, 4186].entries()) tone(c, o, t + i * 0.085, { hz: hz * k, gain: 0.16, seconds: 1.1 }), tone(c, o, t + i * 0.085, { hz: hz * 2.76 * k, gain: 0.05, seconds: 0.35 });
    return 1.5;
  },
  crackle: (c, o, t) => {
    for (const at of [0, 0.05, 0.13, 0.17, 0.31, 0.38, 0.52]) burst(c, o, t + at, { type: 'highpass', hz: 3000, gain: 0.35, seconds: 0.012 });
    return 0.6;
  },
  whistle: (c, o, t) => (tone(c, o, t, { type: 'triangle', hz: 2850, to: 2920, gain: 0.35, seconds: 0.38, attack: 0.02 }), 0.45),
  bubble: (c, o, t, k) => {
    for (const [i, at] of [0, 0.09, 0.16, 0.27, 0.35].entries()) tone(c, o, t + at, { hz: (170 + i * 24) * k, to: (330 + i * 30) * k, gain: 0.35, seconds: 0.07, attack: 0.01 });
    return 0.45;
  },
};

/** A string plucked in memory: noise that runs round in a circle and loses its edge. */
function string(ctx: AudioContext, hz: number): AudioBuffer {
  const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.ceil(rate * 1.3), rate), d = buffer.getChannelData(0);
  // Two courses, slightly apart, give the bağlama its shimmer.
  for (const [detune, seed] of [[1, 777], [1.004, 4242]] as const) {
    const size = Math.max(2, Math.round(rate / (hz * detune))), ring = new Float32Array(size);
    let s: number = seed, old = 0;
    for (let i = 0; i < size; i++) ring[i] = (old = 0.35 * old + 0.65 * (((s = (s * 16807) % 2147483647) / 1073741823.5) - 1));
    for (let i = 0, p = 0; i < d.length; i++) {
      const q = p + 1 === size ? 0 : p + 1, v = ring[p]!;
      d[i] = d[i]! + v * 0.5;
      ring[p] = (v * 0.52 + ring[q]! * 0.48) * 0.9965;
      p = q;
    }
  }
  return buffer;
}

let waiting: readonly ActivityNote[] = [];
let begun = 0;

/** Seconds on the audio clock at which the song handed to `playNotes` started. */
export function songStart(): number {
  return begun;
}

const song: SynthFactory = (ctx, output) => {
  const notes = waiting, t0 = ctx.currentTime + 0.08, strings = new Map<number, AudioBuffer>(), bus = ctx.createGain(), sources: AudioScheduledSourceNode[] = [];
  begun = t0;
  bus.gain.value = 0.6;
  bus.connect(output);
  for (const n of notes) {
    const at = t0 + n.at, volume = n.volume ?? 1;
    if (n.voice === 'saz') {
      if (!strings.has(n.pitch)) strings.set(n.pitch, string(ctx, n.pitch));
      const src = ctx.createBufferSource(), g = ctx.createGain(), end = at + Math.max(0.16, n.length * 1.6);
      src.buffer = strings.get(n.pitch)!;
      g.gain.setValueAtTime(0.9 * volume, at);
      g.gain.setValueAtTime(0.9 * volume, Math.max(at, end - 0.12));
      g.gain.linearRampToValueAtTime(0, end);
      src.connect(g).connect(bus);
      src.start(at);
      src.stop(end + 0.01);
      sources.push(src);
    } else if (n.voice === 'zurna') {
      const osc = ctx.createOscillator(), body = ctx.createBiquadFilter(), bell = ctx.createBiquadFilter(), g = ctx.createGain(), vib = ctx.createOscillator(), depth = ctx.createGain(), end = at + n.length * 0.96;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.pitch * 0.97, at);
      osc.frequency.linearRampToValueAtTime(n.pitch, at + 0.04);
      vib.frequency.value = 5.6;
      depth.gain.value = n.pitch * 0.009;
      vib.connect(depth).connect(osc.frequency);
      Object.assign(body, { type: 'peaking' });
      body.frequency.value = 1150;
      body.gain.value = 12;
      bell.type = 'lowpass';
      bell.frequency.value = 3600;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.13 * volume, at + 0.025);
      g.gain.setValueAtTime(0.11 * volume, end - 0.03);
      g.gain.linearRampToValueAtTime(0, end);
      osc.connect(body).connect(bell).connect(g).connect(bus);
      for (const o of [osc, vib]) {
        o.start(at);
        o.stop(end + 0.02);
        sources.push(o);
      }
    } else if (n.voice === 'bass') tone(ctx, bus, at, { type: 'triangle', hz: n.pitch, gain: 0.35 * volume, seconds: Math.max(0.2, n.length), attack: 0.01 });
    else if (n.pitch < 0.5) tone(ctx, bus, at, { hz: 125, to: 52, gain: 1.1 * volume, seconds: 0.3 }), burst(ctx, bus, at, { type: 'lowpass', hz: 700, gain: 0.4 * volume, seconds: 0.05 });
    else burst(ctx, bus, at, { type: 'highpass', hz: 2200, gain: 0.32 * volume, seconds: 0.05 });
  }
  return {
    stop: (when) => {
      bus.gain.cancelScheduledValues(when);
      bus.gain.setTargetAtTime(0, when, 0.04);
      for (const s of sources) try {
        s.stop(when + 0.3);
      } catch {
        // Already over.
      }
      setTimeout(() => bus.disconnect(), 600);
    },
    duration: Math.max(0, ...notes.map((n) => n.at + n.length)) + 1.5,
  };
};

export function registerSounds(audio: AudioService): void {
  for (const [id, blow] of Object.entries(BLOWS)) {
    audio.register(`activity.${id}`, (ctx, output, opts) => {
      const duration = blow(ctx, output, ctx.currentTime, opts.rate ?? 1);
      return { duration, stop: () => {} };
    });
  }
  audio.register('activity.song', song);
}

export function playNotes(audio: AudioService, notes: readonly ActivityNote[]): ReturnType<AudioService['play']> {
  waiting = notes;
  begun = 0;
  return audio.play('activity.song', { bus: 'music' });
}
