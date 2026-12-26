import type { AudioBus, AudioService, JobService, Logger, SoundHandle, SoundOptions, SynthFactory } from '@contracts';
import type { SoundId } from '@contracts/ext/audio.ts';
import { soundInfo } from '../catalogue.ts';
import { Clips } from '../dsp/clips.ts';
import { clipVoice } from '../live/clip-voice.ts';
import { live } from '../live/index.ts';
import { recipes } from '../recipes/index.ts';
import { Desk } from './desk.ts';
import { electVoices, SPEED_OF_SOUND, VOICE_LIMIT, type Ear } from './hearing.ts';
import { noiseBuffer } from '../live/rig.ts';
import { impulseResponse, SPACES, type Space } from './impulse.ts';
import type { DrawEcho } from './reverb.ts';
import { free, Sound, type Chain, type Muffle, type PlayOptions } from './sound.ts';

/** A drawn one-shot that is not ready in time is dropped: a late footstep is worse than none. */
const PATIENCE = 0.25;
const SILENT: SoundHandle = { playing: false, setPosition() {}, setVolume() {}, setRate() {}, setParam() {}, stop() {} };
/** Drawn as soon as the player has touched the page, most urgent first. Everything else is drawn on first use. */
const SOON = ['ui.', 'step.asphalt', 'step.concrete', 'vehicle.door', 'vehicle.starter', 'body.', 'step.', 'crash.', 'vehicle.', 'weapon.', 'impact.'];

/** Plays sounds: keeps every request, gives the best `VOICE_LIMIT` of them a voice and moves the knobs every frame. */
export class Stage implements AudioService {
  readonly #log: Logger;
  readonly #jobs: JobService | undefined;
  readonly #factories = new Map<string, SynthFactory>();
  readonly #unknown = new Set<string>();
  readonly #sounds = new Set<Sound>();
  readonly #leaving: Chain[] = [];
  readonly #best: Sound[] = [];
  readonly #last = new Map<string, number>();
  /** Start of the latest interface sound of each kind. */
  readonly #clicked = new Map<string, number>();
  readonly #early: Array<(d: Desk) => void> = [];
  readonly ear: Ear = { x: 0, y: 0, z: 0, rightX: 1, rightZ: 0, vx: 0, vy: 0, vz: 0 };
  muffle: Muffle | null = null;
  #ctx: AudioContext | null = null;
  #desk: Desk | null = null;
  #clips: Clips | null = null;
  #paused = false;
  #pausedAt = 0;
  #election = 0;
  /** The short sounds are being drawn ahead. */
  #warm = false;

  constructor(log: Logger, jobs?: JobService) {
    this.#log = log;
    this.#jobs = jobs;
  }

  get context(): AudioContext | null {
    return this.#ctx;
  }
  get stats(): { voices: number; sounds: number; megabytes: number; space: Space } {
    let voices = 0;
    for (const s of this.#sounds) if (s.sounding) voices++;
    return { voices, sounds: this.#sounds.size, megabytes: this.#clips?.megabytes ?? 0, space: this.#desk?.reverb.space ?? 'open' };
  }

  /** Everything that takes time and makes no sound yet: behind the loading screen, so that the first click does not have to wait for it. */
  prepare(): void {
    if (this.#ctx) return;
    this.#ctx = new AudioContext({ latencyHint: 'balanced' });
    this.#desk = new Desk(this.#ctx, this.#echo);
    this.#clips = new Clips(this.#ctx, this.#jobs);
    for (const f of this.#early.splice(0)) f(this.#desk);
    noiseBuffer(this.#ctx, 'white');
    noiseBuffer(this.#ctx, 'pink');
  }

  /** Browsers allow sound only after a gesture: call this from the first one. */
  unlock(): void {
    this.prepare();
    if (this.#ctx!.state !== 'running' && !document.hidden) void this.#ctx!.resume();
    if (this.#warm) return;
    this.#warm = true;
    void this.#warmUp(this.#clips!);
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
    if (!loop && ctx && (opts.bus ?? info.bus) === 'ui') {
      // Two modules that react to the same event would only double the volume.
      if (ctx.currentTime - (this.#clicked.get(id) ?? -1) < 0.05) return SILENT;
      this.#clicked.set(id, ctx.currentTime);
    }
    const sound = new Sound(id, info, opts as PlayOptions, loop, this.#take(id, info.variants));
    sound.onStop = this.#stop;
    this.#sounds.add(sound);
    if (!ctx) return sound;
    sound.mix(this.ear, this.muffle, this.#wet, ctx.currentTime);
    const away = sound.distanceTo(this.ear);
    // Light is faster: thunder, explosions and horns arrive late.
    sound.due = ctx.currentTime + (!loop && info.weight >= 2 && away > 30 ? Math.min(6, away / SPEED_OF_SOUND) : 0);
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
  setting(key: 'master' | 'music' | 'sfx', value: number): void {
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
    if (!ctx || ctx.state !== 'running' || dt <= 0) return;
    const now = ctx.currentTime, wet = this.#wet, election = (this.#election -= dt) <= 0;
    for (const s of this.#sounds) {
      if (s.finished(now)) {
        s.release();
        this.#sounds.delete(s);
        continue;
      }
      // A loop without a voice only has to know its score at the next election.
      if (s.loop && !s.sounding && !election) continue;
      s.track(now);
      s.mix(this.ear, this.muffle, wet, now);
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
  }

  dispose(): void {
    for (const s of this.#sounds) s.release();
    this.#sounds.clear();
    void this.#ctx?.close();
    this.#ctx = null;
    this.#desk = null;
  }

  readonly #echo: DrawEcho = async (space, rate) => this.#jobs?.run('audio/echo', { space, rate }, { priority: 2 }) ?? impulseResponse(SPACES[space], rate, space);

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
    let voices = 0, weakest: Sound | null = null;
    for (const other of this.#sounds) {
      if (!other.sounding) continue;
      voices++;
      if (!weakest || other.score < weakest.score) weakest = other;
    }
    if (s.score < 0.0008 || (voices >= VOICE_LIMIT && weakest!.score >= s.score)) return this.#stop(s);
    if (voices >= VOICE_LIMIT) this.#silence(weakest!, ctx.currentTime);
    this.#start(s, ctx);
  }

  /** Takes the voice away; a loop may come back, a one-shot is over. */
  #silence(s: Sound, now: number): void {
    const chain = s.end(now, s.loop ? 'waiting' : 'done', 0.08);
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
      const buffer = this.#clips!.peek(s.id, s.variant);
      if (!buffer) {
        if (!s.loop && ctx.currentTime > s.due + PATIENCE) this.#stop(s);
        return;
      }
      s.begin(ctx, this.#desk!, (out) => clipVoice(ctx, out, buffer, s.loop, s.startRate));
    }
    s.mix(this.ear, this.muffle, this.#wet, ctx.currentTime);
  }

  #elect(ctx: AudioContext): void {
    const now = ctx.currentTime;
    if (this.#paused) {
      // The world has faded out by now; its voices would only burn time.
      if (now > this.#pausedAt + 0.25) for (const s of this.#sounds) if (s.world && s.sounding) this.#silence(s, now);
      return;
    }
    const best = electVoices(this.#sounds, this.#best);
    for (const s of this.#sounds) if (s.sounding && s.loop && !best.includes(s)) this.#silence(s, now);
    for (const s of best) if (s.state === 'waiting' && s.loop) this.#start(s, ctx);
  }

  async #warmUp(clips: Clips): Promise<void> {
    for (const space of ['street', 'water', 'room'] as const) void this.#desk?.reverb.prepare(space).catch(() => {});
    const ids = Object.keys(recipes).filter((id) => !recipes[id as SoundId]!.loop);
    const order = SOON.flatMap((p) => ids.filter((id) => id.startsWith(p)));
    for (const id of new Set(order)) {
      for (let v = 0; v < soundInfo(id).variants; v++) {
        if (this.#ctx === null) return;
        await clips.load(id, v, 1).catch((e: unknown) => this.#log.warn(`could not draw "${id}"`, e));
      }
    }
  }
}
