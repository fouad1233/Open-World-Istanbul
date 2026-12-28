import type { Point3, SoundHandle, SoundOptions, SynthFactory } from '@contracts';
import { clamp } from '@core/math/scalar.ts';
import type { SoundInfo } from '../catalogue.ts';
import { fromDb } from '../dsp/level.ts';
import { biquad, slide } from '../live/rig.ts';
import type { Muffle } from './cabin.ts';
import type { Desk } from './desk.ts';
import { hear, type Candidate, type Ear, type Heard } from './hearing.ts';

export interface PlayOptions extends SoundOptions {
  /** Belongs to the room or the vehicle the listener sits in: walls do not muffle it. */
  inside?: boolean;
}

type Voice = ReturnType<SynthFactory>;
interface Chain { level: GainNode; tone: BiquadFilterNode | null; pan: StereoPannerNode | null; send: GainNode | null; voice: Voice; freeAt: number }

const OWN = 8, CITY = 0.5;
/** What must be heard over everything, and what other people do. */
const BOLD = /^(horn|siren|crash|weapon|weather\.thunder|ambience\.adhan)/, OTHERS = /^(vehicle|rail|home|body|step)\./;
const heard: Heard = { gain: 1, pan: 0, cutoff: 20000, rate: 1, distance: 0 };
const SOUND_OF_THE_WORLD = new Set(['sfx', 'engine', 'ambience', 'voice']);

/**
 * One call of `play`. The handle lives as long as the caller wants; the nodes behind it exist only while the sound
 * is among the most important ones.
 */
export class Sound implements SoundHandle, Candidate {
  readonly id: string;
  readonly info: SoundInfo;
  readonly bus: SoundInfo['bus'];
  readonly loop: boolean;
  readonly heavy: boolean;
  readonly world: boolean;
  readonly inside: boolean;
  readonly ref: number;
  readonly most: number;
  /** Take of a drawn sound. */
  readonly variant: number;
  /** Context time at which the sound arrives; one-shots wait for it. */
  due = 0;
  score = 0;
  /** Volume at the ear, before the importance and the trim. */
  gain = 0;
  state: 'waiting' | 'sounding' | 'done' = 'waiting';
  readonly #params = new Map<string, number>();
  readonly #at: Point3 | null;
  readonly #before: Point3;
  readonly #velocity: Point3 = { x: 0, y: 0, z: 0 };
  readonly #loudness: number;
  readonly #vary: number;
  /** Gain of the mixer; no two steps are equally loud. */
  readonly #trim: number;
  /** Loudness of its loudest 100 ms at arm's length, linear. */
  readonly level: number;
  /** A single sound of the city: it may be an event, never a fright. */
  readonly #mild: boolean;
  #volume: number;
  #rate: number;
  #chain: Chain | null = null;
  #set = { gain: -1, pan: 9, cutoff: -1, send: -1, rate: -1 };
  #moved = false;
  #movedAt = 0;

  constructor(id: string, info: SoundInfo, o: PlayOptions, loop: boolean, variant: number) {
    this.id = id;
    this.info = info;
    this.loop = loop;
    this.variant = variant;
    this.inside = o.inside ?? false;
    this.ref = o.refDistance ?? info.ref;
    this.most = loop ? info.most : Infinity;
    this.heavy = info.bus === 'engine';
    this.world = SOUND_OF_THE_WORLD.has(o.bus ?? info.bus);
    this.bus = o.bus ?? info.bus;
    this.#at = o.position ? { x: o.position.x, y: o.position.y, z: o.position.z } : null;
    this.#before = { ...(this.#at ?? { x: 0, y: 0, z: 0 }) };
    this.#volume = o.volume ?? 1;
    this.#rate = o.rate ?? 1;
    this.#vary = 1 + (Math.random() * 2 - 1) * info.vary;
    this.#trim = fromDb(info.trim + (loop || !info.vary ? 0 : Math.random() * 3 - 1.5));
    this.level = fromDb(info.level) * this.#trim;
    this.#mild = !loop && this.world && !this.inside && !BOLD.test(id) && (this.bus === 'ambience' || OTHERS.test(id));
    this.#loudness = fromDb(info.level) * info.weight * 4;
  }

  /** Loudness at the ear, linear: drizzle is quieter than a downpour. */
  get loudness(): number {
    return this.gain * this.level * (this.#params.get('intensity') ?? 1) ** 1.5;
  }

  get playing(): boolean {
    return this.state !== 'done';
  }
  get sounding(): boolean {
    return this.state === 'sounding';
  }
  get startRate(): number {
    return this.#rate * this.#vary;
  }

  setPosition(p: Point3): void {
    if (!this.#at) return;
    this.#at.x = p.x;
    this.#at.y = p.y;
    this.#at.z = p.z;
    this.#moved = true;
  }
  setVolume(v: number): void {
    this.#volume = Math.max(0, v);
  }
  setRate(r: number): void {
    this.#rate = clamp(r, 0.05, 8);
  }
  setParam(name: string, value: number): void {
    if (this.#params.get(name) === value) return;
    this.#params.set(name, value);
    this.#chain?.voice.setParam?.(name, value);
  }

  distanceTo(ear: Ear): number {
    return this.#at ? Math.hypot(this.#at.x - ear.x, this.#at.y - ear.y, this.#at.z - ear.z) : 0;
  }

  /**
   * Speed from the positions the caller gave; far things are moved every few frames only. `now` is the time of the game: the clock of the
   * loudspeaker runs in leaps of its own, and dividing the way of a frame by a leap made every passing car warble.
   */
  track(now: number): void {
    if (!this.#at) return;
    const v = this.#velocity, b = this.#before, a = this.#at, dt = now - this.#movedAt;
    if (!this.#moved) {
      if (dt > 0.25) v.x = v.y = v.z = 0;
      return;
    }
    if (dt <= 0) return;
    const k = Math.min(1, dt * 9), x = (a.x - b.x) / dt, y = (a.y - b.y) / dt, z = (a.z - b.z) / dt;
    // A jump is a teleport, not a supersonic car.
    if (x * x + y * y + z * z < 340 * 340) {
      v.x += (x - v.x) * k;
      v.y += (y - v.y) * k;
      v.z += (z - v.z) * k;
    } else v.x = v.y = v.z = 0;
    b.x = a.x;
    b.y = a.y;
    b.z = a.z;
    this.#moved = false;
    this.#movedAt = now;
  }

  /** Works out how loud the sound is at the ear and moves the knobs of its nodes there. `most`: so loud a single sound of the city may be there. */
  mix(ear: Ear, muffle: Muffle | null, wet: number, now: number, most = Infinity): void {
    const v = this.#velocity;
    if (this.#at) hear(ear, this.#at.x, this.#at.y, this.#at.z, v.x, v.y, v.z, this.ref, heard);
    else {
      heard.gain = heard.rate = 1;
      heard.pan = heard.distance = 0;
      heard.cutoff = 20000;
    }
    const left = muffle && this.world && (this.inside || !this.#at || heard.distance > muffle.near) ? muffle.left(this.id, this.inside, this.bus) : null;
    if (left) {
      heard.gain *= left.gain;
      heard.cutoff = Math.min(heard.cutoff, left.cutoff);
    }
    let gain = heard.gain * this.#volume;
    // The bus of the effects is a little louder than the one of the city.
    const ceiling = this.bus === 'ambience' ? most : most * 0.72;
    if (this.#mild && gain * this.level > ceiling) gain = ceiling / this.level;
    this.gain = gain;
    // The order of hearing also says who loses its voice: the city first, what the player does himself last.
    this.score = this.world ? gain * this.#loudness * (this.inside ? OWN : this.bus === 'ambience' ? CITY : 1) : this.#volume > 0 ? 1000 : 0;
    const c = this.#chain;
    if (!c) return;
    const s = this.#set, first = s.gain < 0;
    if (changed(s.gain, gain, 0.01)) glide(c.level.gain, (s.gain = gain) * this.#trim, now, first && !this.loop);
    if (c.tone && changed(s.cutoff, heard.cutoff, 0.02)) glide(c.tone.frequency, (s.cutoff = heard.cutoff), now, first);
    if (c.pan && Math.abs(s.pan - heard.pan) > 0.01) glide(c.pan.pan, (s.pan = heard.pan), now, first);
    // The echo hardly gets weaker with the distance, the direct sound does: far sounds swim.
    if (c.send) {
      const send = this.inside ? 0 : wet * this.info.wet * Math.min(3, 0.6 + heard.distance / (this.ref * 4));
      if (changed(s.send, send, 0.03)) glide(c.send.gain, (s.send = send), now, first);
    }
    const rate = this.#rate * (this.loop || this.info.seconds > 1 ? heard.rate : 1);
    if (Math.abs(s.rate - rate) > 0.0008) c.voice.setRate?.((s.rate = rate));
  }

  /** Builds the nodes and starts the voice. */
  begin(ctx: AudioContext, desk: Desk, make: (output: AudioNode) => Voice): void {
    const level = ctx.createGain(), out = desk.input(this.bus);
    level.gain.value = 0;
    let last: AudioNode = level, tone: BiquadFilterNode | null = null, pan: StereoPannerNode | null = null, send: GainNode | null = null;
    if (this.world) {
      tone = biquad(ctx);
      tone.Q.value = 0.5;
      last = last.connect(tone);
      if (this.#at) {
        pan = ctx.createStereoPanner();
        pan.pan.automationRate = 'k-rate';
        last = last.connect(pan);
      }
      if (this.info.wet > 0) {
        send = ctx.createGain();
        send.gain.value = 0;
        last.connect(send).connect(desk.send(this.bus));
      }
    }
    last.connect(out);
    const voice = make(level);
    for (const [name, value] of this.#params) voice.setParam?.(name, value);
    this.#chain = { level, tone, pan, send, voice, freeAt: voice.duration === undefined ? Infinity : ctx.currentTime + voice.duration + 0.05 };
    this.#set = { gain: -1, pan: 9, cutoff: -1, send: -1, rate: this.#rate };
    this.state = 'sounding';
  }

  /**
   * Ends the nodes. `fade` in seconds; without it a live voice uses its own release (a ferry horn dies away slowly).
   * The caller collects the returned chain after `freeAt`.
   */
  end(now: number, next: 'waiting' | 'done', fade?: number): Chain | null {
    this.state = next;
    const c = this.#chain;
    this.#chain = null;
    if (!c) return null;
    if (fade === undefined && this.loop && this.info.seconds === 0 && this.heavy) fade = 0.12;
    if (fade !== undefined) {
      c.level.gain.cancelScheduledValues(now);
      c.level.gain.setTargetAtTime(0, now, fade / 5);
      c.voice.stop(now + fade);
      c.freeAt = now + fade + 0.3;
    } else {
      c.voice.stop(now);
      c.freeAt = now + 1.6;
    }
    return c;
  }

  /** True when a one-shot has played to its end. */
  finished(now: number): boolean {
    return this.#chain !== null && now > this.#chain.freeAt;
  }

  release(): void {
    if (this.#chain) free(this.#chain);
    this.#chain = null;
    this.state = 'done';
  }

  /** Set by the stage. */
  onStop: (sound: Sound, fade?: number) => void = () => {};
  stop(fade?: number): void {
    if (this.state !== 'done') this.onStop(this, fade);
  }
}

export type { Chain };
export function free(c: Chain): void {
  c.level.disconnect();
  c.tone?.disconnect();
  c.pan?.disconnect();
  c.send?.disconnect();
}
const changed = (a: number, b: number, share: number): boolean => Math.abs(a - b) > share * Math.max(Math.abs(a), 1e-4);
function glide(p: AudioParam, value: number, now: number, jump: boolean): void {
  if (jump) p.setValueAtTime(value, now);
  else slide(p, value, now);
}
