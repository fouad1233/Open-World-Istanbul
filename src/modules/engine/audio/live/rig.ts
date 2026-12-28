import type { SynthFactory } from '@contracts';
import { filter } from '../dsp/biquad.ts';
import { SeededRng } from '@core/math/rng.ts';
import { withRecording } from '../samples/library.ts';
import { PACK } from '../samples/pack.ts';
import { OTHER_TAKES } from '../samples/takes.ts';

export type Voice = ReturnType<SynthFactory>;
/** Live voices also run in an `OfflineAudioContext`, for measuring. */
export type LiveFactory = (ctx: BaseAudioContext, output: AudioNode) => Voice;

/**
 * Time constant of all changes that follow the game: fast enough to feel direct, slow enough to hide the steps between two pictures.
 * `Stage` stretches it when pictures come slowly.
 */
export const pace = { tau: 0.035 };

const targets = new WeakMap<AudioParam, number>();
/** Slides a parameter to `value`; does nothing while it is on its way there already, because every entry in its time line costs time. */
export function slide(p: AudioParam, value: number, now: number, tau = pace.tau): void {
  const old = targets.get(p);
  if (old !== undefined && Math.abs(value - old) <= 0.003 * Math.abs(old) + 1e-6) return;
  targets.set(p, value);
  p.setTargetAtTime(value, now, Math.max(tau, pace.tau));
}

/** A filter whose knobs are read once per block. With the default a moving knob costs a sine, a cosine and a division for every sample. */
export function biquad(ctx: BaseAudioContext): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  for (const p of [f.frequency, f.Q, f.gain, f.detune]) p.automationRate = 'k-rate';
  return f;
}

const buffers = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
/** Buffers shared by all voices of one context. */
export function cached(ctx: BaseAudioContext, key: string, make: () => AudioBuffer): AudioBuffer {
  let map = buffers.get(ctx);
  if (!map) buffers.set(ctx, (map = new Map()));
  let b = map.get(key);
  if (!b) map.set(key, (b = make()));
  return b;
}

/** A few seconds of noise that repeats without a seam. */
export function noiseBuffer(ctx: BaseAudioContext, colour: 'white' | 'pink'): AudioBuffer {
  return cached(ctx, `noise/${colour}`, () => {
    const n = Math.round(ctx.sampleRate * 3), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), rng = new SeededRng(colour);
    for (let i = 0; i < n; i++) d[i] = rng.next() * 2 - 1;
    if (colour === 'white') return b;
    const src = d.slice();
    let b0 = 0, b1 = 0, b2 = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const w = src[i]!;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.3;
      }
    }
    // What pink noise has below 30 Hz only moves the membrane and leaves an offset.
    filter(d, ctx.sampleRate, [['high', 30]], true);
    return b;
  });
}

export interface Source<T extends OscillatorNode | AudioBufferSourceNode = OscillatorNode | AudioBufferSourceNode> { readonly node: T; base: number }

/**
 * Builds a voice from native nodes and takes care of its life: every source is multiplied by the Doppler rate,
 * all of them stop together and everything is disconnected afterwards.
 */
export class Rig {
  readonly ctx: BaseAudioContext;
  readonly out: GainNode;
  readonly #sources: Source[] = [];
  readonly #nodes: AudioNode[] = [];
  readonly #start: number;
  #rate = 1;
  #over = false;

  constructor(ctx: BaseAudioContext, output: AudioNode) {
    this.ctx = ctx;
    this.#start = ctx.currentTime;
    this.out = this.gain(1, output);
  }

  gain(value: number, to: AudioNode | AudioParam = this.out): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = value;
    return this.#wire(g, to);
  }

  filter(type: BiquadFilterType, hz: number, q: number, to: AudioNode = this.out, gainDb = 0): BiquadFilterNode {
    const f = biquad(this.ctx);
    f.type = type;
    f.frequency.value = Math.min(hz, this.ctx.sampleRate * 0.45);
    f.Q.value = q;
    f.gain.value = gainDb;
    return this.#wire(f, to);
  }

  /** Smooth saturation; `amount` 0 = straight. */
  drive(amount: number, to: AudioNode = this.out): WaveShaperNode {
    const s = this.ctx.createWaveShaper(), curve = new Float32Array(1025), k = 1 + amount * 6;
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i - 512) / 512) * k) / Math.tanh(k);
    s.curve = curve;
    return this.#wire(s, to);
  }

  osc(type: OscillatorType, hz: number, to: AudioNode | AudioParam = this.out): Source<OscillatorNode> {
    const node = this.ctx.createOscillator();
    node.type = type;
    return this.#run(node, hz, to);
  }

  /** Endless buffer. `rate` 1 = as recorded; `offset` starts it somewhere else (share of its length). */
  loop(buffer: AudioBuffer, rate = 1, to: AudioNode | AudioParam = this.out, offset = 0): Source<AudioBufferSourceNode> {
    const node = this.ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    return this.#run(node, rate, to, offset * buffer.duration);
  }

  /** Endless piece of a recording. The file may arrive late: `ready` gets the source then, unless the voice is over. */
  take(id: string, variant: number, rate: number, to: AudioNode, ready?: (source: Source<AudioBufferSourceNode>) => void): void {
    const { file, takes } = OTHER_TAKES[id]!, { at, length } = takes[variant % takes.length]!;
    this.#turn(file, undefined, at, at, at + length, rate, to, ready);
  }

  /** Stored sound of `pack.mjs`: begins at its beginning, then the stretch `hold` (seconds from there, default all of it) goes round and round. */
  keep(id: string, rate: number, to: AudioNode, hold?: readonly [number, number], ready?: (source: Source<AudioBufferSourceNode>) => void): void {
    const p = PACK[id];
    if (!p) return;
    const [at, length] = p.takes[0]!;
    this.#turn(p.file, p.rate, at, at + (hold?.[0] ?? 0), at + (hold?.[1] ?? length), rate, to, ready);
  }

  #turn(file: string, stored: number | undefined, at: number, from: number, until: number, rate: number, to: AudioNode, ready?: (source: Source<AudioBufferSourceNode>) => void): void {
    withRecording(this.ctx, file, (buffer) => {
      if (this.#over) return;
      const node = this.ctx.createBufferSource();
      node.buffer = buffer;
      node.loop = true;
      node.loopStart = from;
      node.loopEnd = until;
      const source = this.#run(node, rate, to, at);
      ready?.(source);
    }, stored);
  }

  noise(colour: 'white' | 'pink', to: AudioNode, offset = 0): Source<AudioBufferSourceNode> {
    return this.loop(noiseBuffer(this.ctx, colour), 1, to, offset);
  }

  splitter(channels: number): ChannelSplitterNode {
    const s = this.ctx.createChannelSplitter(channels);
    this.#nodes.push(s);
    return s;
  }

  glide(param: AudioParam, value: number, tau = pace.tau): void {
    // Before the first block has been rendered a glide would be heard as a sweep from the default value.
    if (this.ctx.currentTime <= this.#start) param.value = value;
    else slide(param, value, this.ctx.currentTime, tau);
  }

  /** New frequency or playback rate, still multiplied by the Doppler rate. */
  tune(source: Source, base: number, tau = pace.tau): void {
    source.base = base;
    this.glide(paramOf(source.node), base * this.#rate, tau);
  }

  /** Forces the start value now and slides to `to`: attack bends of horns. */
  bend(source: Source, from: number, to: number, tau: number): void {
    const p = paramOf(source.node), t = this.#start;
    source.base = to;
    p.setValueAtTime(from * this.#rate, t);
    p.setTargetAtTime(to * this.#rate, t, tau);
  }

  voice(setParam?: (name: string, value: number) => void, release = 0.02): Voice {
    return {
      setParam,
      setRate: (r) => {
        if (Math.abs(r - this.#rate) < 0.0005) return;
        this.#rate = r;
        for (const s of this.#sources) this.tune(s, s.base, 0.06);
      },
      stop: (when) => this.stop(when, release),
    };
  }

  stop(when: number, release: number): void {
    this.#over = true;
    const t = Math.max(when, this.ctx.currentTime);
    this.out.gain.setTargetAtTime(0, t, release / 3);
    const end = t + release * 2;
    const last = this.#sources[this.#sources.length - 1];
    if (!last) return this.#free();
    last.node.onended = () => this.#free();
    for (const s of this.#sources) s.node.stop(end);
  }

  #free(): void {
    for (const s of this.#sources) s.node.disconnect();
    for (const n of this.#nodes) n.disconnect();
  }

  #run<T extends OscillatorNode | AudioBufferSourceNode>(node: T, base: number, to: AudioNode | AudioParam, offset = 0): Source<T> {
    paramOf(node).value = base;
    connect(node, to);
    if ('buffer' in node) node.start(this.#start, offset);
    else node.start(this.#start);
    const s: Source<T> = { node, base };
    this.#sources.push(s);
    return s;
  }

  #wire<T extends AudioNode>(node: T, to: AudioNode | AudioParam): T {
    connect(node, to);
    this.#nodes.push(node);
    return node;
  }
}

const paramOf = (n: OscillatorNode | AudioBufferSourceNode): AudioParam => ('playbackRate' in n ? n.playbackRate : n.frequency);
const connect = (n: AudioNode, to: AudioNode | AudioParam): void => {
  if (to instanceof AudioParam) n.connect(to);
  else n.connect(to);
};
