import type { AudioBus } from '@contracts';
import { clamp } from '@core/math/scalar.ts';
import { Reverb, type DrawEcho } from './reverb.ts';

export const BUSES: readonly AudioBus[] = ['sfx', 'engine', 'ambience', 'music', 'voice', 'ui'];
/** Everything that belongs to the world: silent in the pause menu, dull under water. */
const WORLD = new Set<AudioBus>(['sfx', 'engine', 'ambience', 'voice']);
const LIMIT_DB = -7, RATIO = 20;
/**
 * The one gain of the whole game, for the default sliders. Goals: a busy square -26 LUFS, a car with its radio -24, a chase -20, see the README.
 * The small loudspeaker of a phone gets 6.5 dB more.
 */
export const LOUD = { computer: 3.8, phone: 8 };
/** What the world does when no picture has come for `after` seconds: it sinks to `left`. */
export const HANG = { after: 0.5, tau: 0.25, left: 0.1 };
/** Engines, exhausts, tyres and the wind around the car run for hours: they stay in the background, whatever else plays.
 * So does the murmur of the city. All stations are mastered at -16 LUFS, far louder than anything of the world. */
const QUIET: Partial<Record<AudioBus, number>> = { engine: 0.36, ambience: 1.08, music: 0.3, ui: 0.55 };
/**
 * The murmur of the city runs for hours. Its treble is the hiss of streets, waves and microphones, its bass only shakes the loudspeaker: both
 * are taken back on its bus. A phone gives little treble and no bass by itself, so there it keeps more of the one and loses the other.
 */
export const CITY = { computer: { bass: 60, treble: -5 }, phone: { bass: 130, treble: -2.5 } };
const TREBLE_FROM = 4000;
/** The compressor of Web Audio adds this much by itself (specification: `(1 / full range gain) ^ 0.6`). */
const MAKEUP = 10 ** ((-LIMIT_DB * (1 - 1 / RATIO) * 0.6) / 20);

interface Strip { input: GainNode; duck: GainNode; focus: GainNode; volume: GainNode; /** What goes into the echo; it follows the volume. */ send: GainNode; user: number; level: number; /** Target of `focus`. */ now: number }

/**
 * The mixing desk: `voice -> bus -> (world filter) -> master -> limiter -> loudspeaker`, with a reverb next to the world buses.
 */
export class Desk {
  readonly reverb: Reverb;
  readonly #ctx: BaseAudioContext;
  readonly #strips = new Map<AudioBus, Strip>();
  readonly #world: GainNode;
  readonly #hand: GainNode;
  readonly #loud: number;
  readonly #water: BiquadFilterNode;
  readonly #music: GainNode;
  readonly #master: GainNode;
  readonly #end: AudioNode;
  readonly #sleep: GainNode;
  readonly #settings = { master: 0.8, music: 0.7, sfx: 0.9, city: 0.7 };

  constructor(ctx: BaseAudioContext, echo: DrawEcho | null, loud = LOUD.computer) {
    this.#ctx = ctx;
    this.#loud = loud;
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049);
    // Straight up to 0.7, then a soft shoulder that ends at -1.3 dB: what the limiter is too slow for never leaves the range.
    for (let i = 0; i < curve.length; i++) {
      const x = (i - 1024) / 1024 * 2, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.16 * Math.tanh((a - 0.7) / 0.16));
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
    this.#hand = this.#gain(1, this.#water);
    this.#world = this.#gain(1, this.#hand);
    this.#music = this.#gain(1, this.#master);
    this.reverb = new Reverb(ctx, this.#world, echo);
    for (const bus of BUSES) {
      const volume = this.#gain(1, bus === 'ambience' ? this.#city(loud === LOUD.phone ? CITY.phone : CITY.computer) : WORLD.has(bus) ? this.#world : bus === 'music' ? this.#music : this.#master), focus = this.#gain(1, volume), duck = this.#gain(1, focus);
      this.#strips.set(bus, { input: this.#gain(1, duck), duck, focus, volume, send: this.#gain(1, this.reverb.input), user: 1, level: 1, now: 1 });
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

  /** Where the echo of a sound of this bus begins. */
  send(bus: AudioBus): AudioNode {
    return this.#strips.get(bus)!.send;
  }

  /** From the player's settings. */
  setting(key: 'master' | 'music' | 'sfx' | 'city', value: number): void {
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
      for (const [g, value] of [[s.focus, to], [s.send, s.level * to]] as const) g.gain.setTargetAtTime(value, this.#ctx.currentTime, to < s.now ? 0.04 : 0.25);
      s.now = to;
    }
  }

  /**
   * Call for every picture. When the game hangs nobody steers its voices: the engine stays on one tone and a loop of half a second comes again
   * and again, like a broken record. So the world sinks by itself unless this is called again; the radio plays on.
   */
  steered(): void {
    const g = this.#hand.gain, t = this.#ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1, t, 0.05);
    g.setTargetAtTime(HANG.left, t + HANG.after, HANG.tau);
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
    const t = this.#ctx.currentTime, { master, music, sfx, city } = this.#settings;
    // Sliders follow the ear: half way down is half as loud, not half the voltage.
    const loud = (v: number): number => v ** 1.6;
    this.#master.gain.setTargetAtTime(loud(master) * this.#loud, t, 0.03);
    for (const [bus, s] of this.#strips) {
      s.level = s.user * (QUIET[bus] ?? 1) * loud(bus === 'music' ? music : bus === 'ambience' ? city : sfx);
      s.volume.gain.setTargetAtTime(s.level, t, 0.03);
      s.send.gain.setTargetAtTime(s.level * s.now, t, 0.03);
    }
  }

  #city({ bass, treble }: { bass: number; treble: number }): AudioNode {
    const low = this.#ctx.createBiquadFilter(), high = this.#ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = bass;
    high.type = 'highshelf';
    high.frequency.value = TREBLE_FROM;
    high.gain.value = treble;
    low.connect(high).connect(this.#world);
    return low;
  }

  #gain(value: number, to: AudioNode): GainNode {
    const g = this.#ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }
}
