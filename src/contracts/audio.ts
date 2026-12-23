/** Sound. Everything is synthesised or CC0, so the game can be sold. */
import type { Point3, Unsubscribe, LocalText } from './common.ts';

export type AudioBus = 'sfx' | 'engine' | 'ambience' | 'music' | 'voice' | 'ui';

export interface SoundOptions {
  position?: Point3;
  volume?: number;
  /** Playback rate; 1 = recorded pitch. */
  rate?: number;
  loop?: boolean;
  bus?: AudioBus;
  /** Metres to half volume. */
  refDistance?: number;
}

export interface SoundHandle {
  setPosition(p: Point3): void;
  setVolume(v: number): void;
  setRate(r: number): void;
  /** Synth parameter: `rpm`, `load`, `speed`... */
  setParam(name: string, value: number): void;
  stop(fade?: number): void;
  readonly playing: boolean;
}

/** Builds a voice on the shared AudioContext. */
export type SynthFactory = (ctx: AudioContext, output: AudioNode, opts: SoundOptions) => {
  setParam?(name: string, value: number): void;
  setRate?(r: number): void;
  stop(when: number): void;
  /** Seconds; omit for endless sounds. */
  duration?: number;
};

export interface AudioService {
  readonly context: AudioContext | null;
  /** Unknown ids are logged once and ignored. */
  play(id: string, opts?: SoundOptions): SoundHandle;
  /** Any module can add sounds: `register('horn.ferry', factory)`. */
  register(id: string, factory: SynthFactory): void;
  has(id: string): boolean;
  duck(bus: AudioBus, amount: number, seconds: number): void;
  setBusVolume(bus: AudioBus, volume: number): void;
}

/** `src/content/radio/<id>/index.ts` */
export interface RadioStation {
  id: string;
  name: string;
  frequency: string;
  genre: LocalText;
  dj: LocalText;
  color: string;
  /** Starts generative music into `output`; must sound continuous after a long time. */
  start(ctx: AudioContext, output: AudioNode, seed: number): { stop(): void; nowPlaying(): { title: string; artist: string } };
}

export interface RadioService {
  readonly stations: ReadonlyArray<{ id: string; name: string; frequency: string; color: string }>;
  readonly current: string | null;
  tune(id: string | null): void;
  next(step?: 1 | -1): void;
  nowPlaying(): { title: string; artist: string } | null;
  onChange(handler: (id: string | null) => void): Unsubscribe;
}
