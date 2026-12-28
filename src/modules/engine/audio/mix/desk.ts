import type { AudioBus } from '@contracts';
import { clamp } from '@core/math/scalar.ts';
import { Reverb, type DrawEcho } from './reverb.ts';

export const BUSES: readonly AudioBus[] = ['sfx', 'engine', 'ambience', 'music', 'voice', 'ui'];
/** Everything that belongs to the world: silent in the pause menu, dull under water. */
const WORLD = new Set<AudioBus>(['sfx', 'engine', 'ambience', 'voice']);
const LIMIT_DB = -7, RATIO = 20;
/** Engines, exhausts, tyres and the wind around the car run for hours: they stay in the background, whatever else plays.
 * So does the murmur of the city. Music is mastered far louder than anything of the world: untamed, a radio is 17 dB above the street. */
const QUIET: Partial<Record<AudioBus, number>> = { engine: 0.5, ambience: 0.72, music: 0.62 };
/** The compressor of Web Audio adds this much by itself (specification: `(1 / full range gain) ^ 0.6`). */
const MAKEUP = 10 ** ((-LIMIT_DB * (1 - 1 / RATIO) * 0.6) / 20);

interface Strip { input: GainNode; duck: GainNode; focus: GainNode; volume: GainNode; user: number; /** Target of `focus`. */ now: number }

/**
 * The mixing desk: `voice -> bus -> (world filter) -> master -> limiter -> loudspeaker`, with a reverb next to the world buses.
 */
export class Desk {
  readonly reverb: Reverb;
  readonly #ctx: BaseAudioContext;
  readonly #strips = new Map<AudioBus, Strip>();
  readonly #world: GainNode;
  readonly #water: BiquadFilterNode;
  readonly #music: GainNode;
  readonly #master: GainNode;
  readonly #end: AudioNode;
  readonly #sleep: GainNode;
  readonly #settings = { master: 0.8, music: 0.7, sfx: 0.9 };

  constructor(ctx: BaseAudioContext, echo: DrawEcho | null) {
    this.#ctx = ctx;
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049);
    // Straight up to 0.8, then a soft shoulder: what the limiter is too slow for never leaves the range.
    for (let i = 0; i < curve.length; i++) {
      const x = (i - 1024) / 1024 * 2, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19));
    }
    clip.curve = curve;
    clip.connect(ctx.destination);
    this.#end = clip;
    const trim = this.#gain(0.5 / MAKEUP, clip), limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = LIMIT_DB;
    limiter.knee.value = 4;
    limiter.ratio.value = RATIO;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    limiter.connect(trim);
    this.#sleep = this.#gain(1, limiter);
    this.#master = this.#gain(this.#settings.master, this.#sleep);
    this.#water = ctx.createBiquadFilter();
    this.#water.frequency.value = 20000;
    this.#water.connect(this.#master);
    this.#world = this.#gain(1, this.#water);
    this.#music = this.#gain(1, this.#master);
    this.reverb = new Reverb(ctx, this.#world, echo);
    for (const bus of BUSES) {
      const volume = this.#gain(1, WORLD.has(bus) ? this.#world : bus === 'music' ? this.#music : this.#master), focus = this.#gain(1, volume), duck = this.#gain(1, focus);
      this.#strips.set(bus, { input: this.#gain(1, duck), duck, focus, volume, user: 1, now: 1 });
    }
    this.#apply();
  }

  /** Taps what goes to the loudspeaker, for meters. */
  meter(): AnalyserNode {
    const a = this.#ctx.createAnalyser();
    this.#end.connect(a);
    return a;
  }

  input(bus: AudioBus): AudioNode {
    return this.#strips.get(bus)!.input;
  }

  /** From the player's settings. */
  setting(key: 'master' | 'music' | 'sfx', value: number): void {
    this.#settings[key] = clamp(value, 0, 1);
    this.#apply();
  }

  setBus(bus: AudioBus, volume: number): void {
    this.#strips.get(bus)!.user = clamp(volume, 0, 4);
    this.#apply();
  }

  /** Turns a bus down by `amount` (0..1) for a while; it comes back slowly. */
  duck(bus: AudioBus, amount: number, seconds: number): void {
    const g = this.#strips.get(bus)!.duck.gain, t = this.#ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - clamp(amount, 0, 1), t, 0.03);
    g.setTargetAtTime(1, t + seconds, 0.35);
  }

  /** Who may speak now, see `manners.ts`: steps back fast, comes back slowly. */
  focus(gains: Readonly<Record<AudioBus, number>>): void {
    for (const [bus, s] of this.#strips) {
      const to = gains[bus];
      if (to === s.now) continue;
      s.focus.gain.setTargetAtTime(to, this.#ctx.currentTime, to < s.now ? 0.07 : 0.45);
      s.now = to;
    }
  }

  /** Down before the browser stops the clock, up again after it: cut in the middle of a wave the loudspeaker cracks. */
  asleep(asleep: boolean): void {
    this.#sleep.gain.setTargetAtTime(asleep ? 0 : 1, this.#ctx.currentTime, asleep ? 0.012 : 0.05);
  }

  underWater(inside: boolean): void {
    this.#water.frequency.setTargetAtTime(inside ? 480 : 20000, this.#ctx.currentTime, inside ? 0.04 : 0.12);
  }

  paused(paused: boolean): void {
    const t = this.#ctx.currentTime;
    this.#world.gain.setTargetAtTime(paused ? 0 : 1, t, paused ? 0.03 : 0.12);
    this.#music.gain.setTargetAtTime(paused ? 0 : 1, t, paused ? 0.06 : 0.2);
  }

  #apply(): void {
    const t = this.#ctx.currentTime, { master, music, sfx } = this.#settings;
    // Sliders follow the ear: half way down is half as loud, not half the voltage.
    const loud = (v: number): number => v ** 1.6;
    this.#master.gain.setTargetAtTime(loud(master) * 1.9, t, 0.03);
    for (const [bus, s] of this.#strips) s.volume.gain.setTargetAtTime(s.user * (QUIET[bus] ?? 1) * loud(bus === 'music' ? music : sfx), t, 0.03);
  }

  #gain(value: number, to: AudioNode): GainNode {
    const g = this.#ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }
}
