import type { AudioBus, AudioService, JobService, Logger, SoundHandle, SoundOptions, SynthFactory } from '@contracts';
import type { SoundId } from '@contracts/ext/audio.ts';
import { soundInfo } from '../catalogue.ts';
import { Clips } from '../dsp/clips.ts';
import { clipVoice } from '../live/clip-voice.ts';
import { live } from '../live/index.ts';
import { recipes } from '../recipes/index.ts';
import { Desk, LOUD } from './desk.ts';
import { COMPUTER, electVoices, INAUDIBLE, PHONE, SPEED_OF_SOUND, type Ear } from './hearing.ts';
import { prepare } from '../live/index.ts';
import { noiseBuffer, pace } from '../live/rig.ts';
import { ENGINE_TAKES } from '../samples/takes.ts';
import { recording } from '../samples/library.ts';
import { impulseResponse, SPACES, type Space } from './impulse.ts';
import { Doubles, Manners, tooLate } from './manners.ts';
import { Relief } from './relief.ts';
import type { DrawEcho } from './reverb.ts';
import type { Muffle } from './cabin.ts';
import { free, Sound, type Chain, type PlayOptions } from './sound.ts';

const SILENT: SoundHandle = { playing: false, setPosition() {}, setVolume() {}, setRate() {}, setParam() {}, stop() {} };
/** Sound that comes from closer than this is not delayed by the air: up to here the ear does not notice, a crash next to the car would. */
const FAR = 120;
/** One-shots of one kind at the same time: a flock of forty pigeons sounds like four pairs of wings. */
const FLOCK = 4;
/** From this volume at the ear on, a horn, siren or shot makes the city and the radio step back. */
const ALARMING = 0.25;
/**
 * A gull, a plate or the brakes of a bus rise at most about 12 dB above the murmur around them (their loudest moment is compared with the
 * loudest of the beds, which lies 4 dB over the middle), and in a silent street above this level.
 */
const ABOVE = 2, SILENCE = 0.007;
/** From this volume at the ear on an explosion takes the breath away. */
const BLAST = 0.5;
/** Milliseconds: how often a stopped loudspeaker is woken, how long its clock may stand while pictures go on. */
const WAKE = 1000, STUCK = 2500;

/** Plays sounds: keeps every request, gives the best of them a voice and moves the knobs every frame. */
export class Stage implements AudioService {
  readonly #log: Logger;
  readonly #jobs: JobService | undefined;
  readonly #factories = new Map<string, SynthFactory>();
  readonly #unknown = new Set<string>();
  readonly #sounds = new Set<Sound>();
  readonly #leaving: Chain[] = [];
  readonly #best: Sound[] = [];
  readonly #last = new Map<string, number>();
  readonly #doubles = new Doubles();
  readonly #manners = new Manners();
  readonly #phone: boolean;
  readonly #relief: Relief;
  readonly #early: Array<(d: Desk) => void> = [];
  readonly ear: Ear = { x: 0, y: 0, z: 0, rightX: 1, rightZ: 0, vx: 0, vy: 0, vz: 0 };
  muffle: Muffle | null = null;
  /** Music plays that belongs to the player: his radio. */
  radio = false;
  #ctx: AudioContext | null = null;
  #desk: Desk | null = null;
  #clips: Clips | null = null;
  #paused = false;
  #pausedAt = 0;
  #election = 0;
  /** Seconds until the breaks are counted again. */
  #count = 1;
  /** Seconds of the game, for speeds. */
  #clock = 0;
  #step = 1 / 30;
  /** The player has touched the page. */
  #unlocked = false;
  #speaking = false;
  #blast = false;
  /** Loudness a single sound of the city may have at the ear. */
  #most = SILENCE * ABOVE;
  #hidden = false;
  #woken = 0;
  #seen = { clock: -1, wall: 0 };

  /** `phone`: half the voices, no echo, a longer buffer. */
  constructor(log: Logger, jobs?: JobService, phone = false) {
    this.#phone = phone;
    this.#relief = new Relief(phone ? PHONE : COMPUTER);
    this.#log = log;
    this.#jobs = jobs;
  }

  get context(): AudioContext | null {
    return this.#ctx;
  }
  get stats(): { voices: number; /** So many may sound at the moment. */ most: number; sounds: number; megabytes: number; space: Space; /** What the browser itself counts: how often and how long the loudspeaker had nothing to play. */ breaks: string } {
    let voices = 0;
    for (const s of this.#sounds) if (s.sounding) voices++;
    const played = this.#played;
    return { voices, most: this.#relief.limits.voices, sounds: this.#sounds.size, megabytes: this.#clips?.megabytes ?? 0, space: this.#desk?.reverb.space ?? 'open', breaks: played ? `${played.underrunEvents}, ${played.underrunDuration.toFixed(2)} s` : 'unknown' };
  }
  /** Id and volume at the ear of what is heard most. */
  loudest(n: number): string {
    return [...this.#sounds].filter((s) => s.sounding).sort((a, b) => b.gain - a.gain).slice(0, n).map((s) => `${s.id} ${s.gain.toFixed(2)}`).join(', ');
  }

  /** Everything that takes time and makes no sound yet: behind the loading screen, so that the first click finds all sounds ready. */
  prepare(): void {
    if (this.#ctx) return;
    this.#ctx = new AudioContext({ latencyHint: 'balanced' });
    this.#desk = new Desk(this.#ctx, this.#phone ? null : this.#echo, this.#phone ? LOUD.phone : LOUD.computer);
    this.#clips = new Clips(this.#ctx, this.#jobs);
    for (const f of this.#early.splice(0)) f(this.#desk);
    noiseBuffer(this.#ctx, 'white');
    noiseBuffer(this.#ctx, 'pink');
    void this.#load(this.#ctx, this.#clips);
  }

  /** Browsers allow sound only after a gesture: call this from the first one. */
  unlock(): void {
    this.prepare();
    this.#unlocked = true;
    if (this.#ctx!.state !== 'running' && !this.#hidden) void this.#ctx!.resume();
  }

  /** The page went into the background or came back: fades, then stops the clock. */
  sleep(hidden: boolean): void {
    this.#hidden = hidden;
    const ctx = this.#ctx;
    if (!ctx) return;
    this.#desk!.asleep(hidden);
    if (hidden) setTimeout(() => void (this.#hidden && ctx.state === 'running' && ctx.suspend()), 80);
    else if (this.#unlocked) void ctx.resume();
  }

  /** Speech that does not run through this desk, such as the voice of the browser. */
  speaking(on: boolean): void {
    this.#speaking = on;
  }

  /** Fetches the recordings of a sound before it is wanted. */
  fetch(id: string): void {
    if (this.#ctx) void prepare(this.#ctx, id).catch(() => {});
  }

  play(id: string, opts: SoundOptions = {}): SoundHandle {
    if (!this.has(id)) {
      if (!this.#unknown.has(id)) this.#log.warn(`unknown sound "${id}"; see src/contracts/ext/audio.ts`);
      this.#unknown.add(id);
      return SILENT;
    }
    const info = soundInfo(id), loop = (id in live && !this.#factories.has(id)) || (opts.loop ?? (this.#factories.has(id) || info.loop));
    const ctx = this.#ctx, waiting = !ctx || ctx.state !== 'running' || (this.#paused && (opts.bus ?? info.bus) !== 'ui');
    if (waiting && !loop) return SILENT;
    // One voice at a time: a second speaker is not understood and makes the first one unintelligible.
    if (!loop && (opts.bus ?? info.bus) === 'voice' && this.#speech()) return SILENT;
    const sound = new Sound(id, info, opts as PlayOptions, loop, this.#take(id, info.variants));
    sound.onStop = this.#stop;
    this.#sounds.add(sound);
    if (!ctx) return sound;
    sound.mix(this.ear, this.muffle, this.#wet, ctx.currentTime, this.#most);
    // Two modules that react to the same event, or two pistols in the same frame, would only double the volume.
    if (!loop && this.#doubles.again(id, ctx.currentTime, sound.gain, info.gap)) {
      this.#sounds.delete(sound);
      return SILENT;
    }
    const away = sound.distanceTo(this.ear);
    // Light is faster: thunder and far explosions arrive late.
    sound.due = ctx.currentTime + (!loop && info.weight >= 2 && away > FAR ? Math.min(6, away / SPEED_OF_SOUND) : 0);
    if (!loop) this.#admit(sound, ctx);
    else this.#election = 0;
    return sound;
  }

  register(id: string, factory: SynthFactory): void {
    this.#factories.set(id, factory);
  }
  has(id: string): boolean {
    return this.#factories.has(id) || id in live || id in recipes;
  }
  duck(bus: AudioBus, amount: number, seconds: number): void {
    this.#desk?.duck(bus, amount, seconds);
  }
  setBusVolume(bus: AudioBus, volume: number): void {
    this.#withDesk((d) => d.setBus(bus, volume));
  }
  setting(key: 'master' | 'music' | 'sfx' | 'city', value: number): void {
    this.#withDesk((d) => d.setting(key, value));
  }
  setSpace(space: Space): void {
    this.#desk?.reverb.set(space);
  }
  underWater(inside: boolean): void {
    this.#desk?.underWater(inside);
  }

  meter(): AnalyserNode | null {
    return this.#desk?.meter() ?? null;
  }

  pause(paused: boolean): void {
    this.#paused = paused;
    this.#desk?.paused(paused);
    this.#pausedAt = this.#ctx?.currentTime ?? 0;
    this.#election = 0;
  }

  update(dt: number): void {
    const ctx = this.#ctx;
    if (!ctx || dt <= 0 || !this.#awake(ctx)) return;
    this.#clock += dt;
    if ((this.#count -= dt) <= 0) {
      this.#count = 1;
      if (this.#played) this.#relief.step(this.#played.underrunDuration);
    }
    // Between two late pictures a short glide would arrive and wait: that is heard as steps.
    this.#step += (dt - this.#step) * 0.2;
    pace.tau = Math.min(0.12, Math.max(0.035, 1.2 * this.#step));
    let alarm = false, radio = false, bed = 0;
    const now = ctx.currentTime, wet = this.#wet, election = (this.#election -= dt) <= 0;
    for (const s of this.#sounds) {
      if (s.finished(now)) {
        s.release();
        this.#sounds.delete(s);
        continue;
      }
      // A loop without a voice only has to know its score at the next election.
      if (s.loop && !s.sounding && !election) continue;
      s.track(this.#clock);
      s.mix(this.ear, this.muffle, wet, now, this.#most);
      if (s.sounding) {
        if (s.loop && s.bus === 'ambience') bed += s.loudness ** 2;
        if (s.bus === 'music') radio = true;
        else if (s.bus === 'sfx' && s.gain > ALARMING && s.info.weight >= 2 && s.info.ref >= 10) alarm = true;
      }
      if (s.state === 'waiting' && !s.loop) this.#start(s, ctx);
    }
    for (let i = this.#leaving.length - 1; i >= 0; i--) {
      if (now < this.#leaving[i]!.freeAt) continue;
      free(this.#leaving[i]!);
      this.#leaving.splice(i, 1);
    }
    if (election) {
      this.#election = 0.1;
      this.#elect(ctx);
      this.#desk!.reverb.sweep();
    }
    this.#desk!.focus(this.#manners.update(now, { speech: this.#speech(), alarm, blast: this.#blast, radio }));
    this.radio = radio;
    this.#most = Math.max(SILENCE, Math.sqrt(bed)) * ABOVE;
    this.#blast = false;
    this.#desk!.steered();
  }

  dispose(): void {
    for (const s of this.#sounds) s.release();
    this.#sounds.clear();
    void this.#ctx?.close();
    this.#ctx = null;
    this.#desk = null;
  }

  readonly #echo: DrawEcho = async (space, rate) => this.#jobs?.run('audio/echo', { space, rate }, { priority: 2 }) ?? impulseResponse(SPACES[space], rate, space);

  /** Chrome counts what the loudspeaker missed. */
  get #played(): { underrunEvents: number; underrunDuration: number } | undefined {
    return (this.#ctx as { playbackStats?: { underrunEvents: number; underrunDuration: number } } | null)?.playbackStats;
  }

  get #wet(): number {
    return !this.#desk || this.#desk.reverb.space === 'open' ? 0 : 1;
  }

  #withDesk(f: (d: Desk) => void): void {
    if (this.#desk) f(this.#desk);
    else this.#early.push(f);
  }

  /** Never the same take twice in a row. */
  #take(id: string, variants: number): number {
    if (variants < 2) return 0;
    const last = this.#last.get(id) ?? -1;
    let v = Math.floor(Math.random() * (variants - (last < 0 ? 0 : 1)));
    if (last >= 0 && v >= last) v++;
    this.#last.set(id, v);
    return v;
  }

  readonly #stop = (s: Sound, fade?: number): void => {
    const drawn = s.id in recipes;
    const chain = s.end(this.#ctx?.currentTime ?? 0, 'done', fade ?? (drawn ? 0.05 : undefined));
    if (chain) this.#leaving.push(chain);
    this.#sounds.delete(s);
  };

  /** A new one-shot takes a free voice or the one of the weakest sound, if that is weaker. */
  #admit(s: Sound, ctx: AudioContext): void {
    let voices = 0, same = 0, weakest: Sound | null = null;
    for (const other of this.#sounds) {
      if (!other.sounding) continue;
      voices++;
      if (other.id === s.id) same++;
      if (!weakest || other.score < weakest.score) weakest = other;
    }
    const full = voices >= this.#relief.limits.voices;
    if (s.score < INAUDIBLE || same >= FLOCK || (full && weakest!.score >= s.score)) return this.#stop(s);
    if (full) this.#silence(weakest!, ctx.currentTime);
    this.#start(s, ctx);
  }

  /** Takes the voice away; a loop may come back, a one-shot is over. */
  #silence(s: Sound, now: number): void {
    const chain = s.end(now, s.loop ? 'waiting' : 'done', s.loop ? 0.35 : 0.1);
    if (chain) this.#leaving.push(chain);
    if (!s.loop) this.#sounds.delete(s);
  }

  #start(s: Sound, ctx: AudioContext): void {
    if (ctx.currentTime < s.due) {
      if (s.id in recipes) this.#clips!.peek(s.id, s.variant);
      return;
    }
    const factory = this.#factories.get(s.id), synth = live[s.id as SoundId];
    if (factory) s.begin(ctx, this.#desk!, (out) => factory(ctx, out, { rate: s.startRate, loop: s.loop, bus: s.bus }));
    else if (synth) s.begin(ctx, this.#desk!, (out) => synth(ctx, out));
    else {
      const cut = this.#clips!.peek(s.id, s.variant);
      if (!cut || (!s.loop && tooLate(ctx.currentTime, s.due))) {
        if (!s.loop && tooLate(ctx.currentTime, s.due)) this.#stop(s);
        return;
      }
      s.begin(ctx, this.#desk!, (out) => clipVoice(ctx, out, cut, s.loop, s.startRate));
    }
    s.mix(this.ear, this.muffle, this.#wet, ctx.currentTime, this.#most);
    if (s.id === 'weapon.explosion' && s.gain > BLAST) this.#blast = true;
  }

  #elect(ctx: AudioContext): void {
    const now = ctx.currentTime;
    if (this.#paused) {
      // The world has faded out by now; its voices would only burn time.
      if (now > this.#pausedAt + 0.25) for (const s of this.#sounds) if (s.world && s.sounding) this.#silence(s, now);
      return;
    }
    const best = electVoices(this.#sounds, this.#best, this.#relief.limits);
    for (const s of this.#sounds) if (s.sounding && s.loop && !best.includes(s)) this.#silence(s, now);
    for (const s of best) if (s.state === 'waiting' && s.loop) this.#start(s, ctx);
  }

  #speech(): boolean {
    if (this.#speaking) return true;
    for (const s of this.#sounds) if (s.bus === 'voice' && s.sounding) return true;
    return false;
  }

  /**
   * True while the loudspeaker runs. A phone call, a locked screen or unplugged headphones stop the clock, and nobody tells the page when it
   * may go on; some devices even say "running" and stand still.
   */
  #awake(ctx: AudioContext): boolean {
    const wall = performance.now(), seen = this.#seen, stopped = ctx.state !== 'running';
    if (!stopped && ctx.currentTime !== seen.clock) {
      seen.clock = ctx.currentTime;
      seen.wall = wall;
      return true;
    }
    if (!this.#unlocked || this.#hidden || wall - this.#woken < WAKE) return !stopped;
    if (stopped) {
      this.#woken = wall;
      ctx.resume().catch(() => {});
    } else if (wall - seen.wall > STUCK) {
      this.#woken = seen.wall = wall;
      this.#log.warn('the clock of the loudspeaker stands still: starting it again');
      void ctx.suspend().then(() => ctx.resume());
    }
    return !stopped;
  }

  /** What the first minute needs comes first; a phone keeps only what it plays. */
  async #load(ctx: AudioContext, clips: Clips): Promise<void> {
    const quiet = (p: Promise<unknown>): Promise<unknown> => p.catch((e: unknown) => this.#log.warn('a recording is missing', e));
    await Promise.all([quiet(clips.warm()), quiet(recording(ctx, 'i4')), quiet(recording(ctx, 'street'))]);
    if (this.#phone) return;
    for (const space of ['street', 'water', 'room'] as const) await quiet(this.#desk?.reverb.prepare(space) ?? Promise.resolve());
    for (const file of Object.keys(ENGINE_TAKES)) if (this.#ctx) await quiet(recording(ctx, file));
  }
}
