/** The frame of a song: tempo, metre, key and form first (cheap, enough to know its length), then the tracks. */
import { SeededRng } from '@core/math/rng.ts';
import type { Rng } from '@contracts';
import type { InstrumentId } from '../instruments/catalogue.ts';
import type { Note } from '../instruments/types.ts';
import { MAKAMS, type ChordSymbol, type Makam, type MakamId } from '../theory/makam.ts';
import { METERS, type Meter, type MeterId } from '../theory/rhythm.ts';

export type SectionKind = 'intro' | 'verse' | 'pre' | 'chorus' | 'inter' | 'solo' | 'bridge' | 'break' | 'outro';

const LETTER: Record<string, SectionKind> = { I: 'intro', V: 'verse', P: 'pre', C: 'chorus', N: 'inter', S: 'solo', B: 'bridge', K: 'break', O: 'outro' };
const ENERGY: Record<SectionKind, number> = { intro: 0.45, verse: 0.5, pre: 0.65, chorus: 0.95, inter: 0.8, solo: 0.8, bridge: 0.35, break: 0.2, outro: 0.55 };

export interface Section {
  kind: SectionKind;
  /** How many sections of this kind came before. */
  turn: number;
  bar: number;
  bars: number;
  /** 0..1 */
  energy: number;
  /** Semitones above the song's key: the lift before the last chorus. */
  lift: number;
}

export interface SongPlan {
  seed: string;
  bpm: number;
  meter: Meter;
  makam: Makam;
  /** MIDI number of the tonic, about 50..62. */
  tonic: number;
  sections: Section[];
  bars: number;
  /** 0 straight .. 0.33 triplets: delay of every second sixteenth. */
  swing: number;
  seconds: number;
}

export interface PlanOptions {
  bpm: readonly [number, number];
  meters: Partial<Record<MeterId, number>>;
  makams: Partial<Record<MakamId, number>>;
  /** `I4 V8 P4 C8 ...`: letter and bars; `+2` lifts the key from there on. */
  forms: readonly string[];
  tonic: readonly [number, number];
  swing?: number;
}

export function planSong(seed: string, o: PlanOptions): SongPlan {
  const rng = new SeededRng(`${seed}:plan`);
  const bpm = Math.round(rng.range(o.bpm[0], o.bpm[1]));
  const meter = METERS[rng.weighted(o.meters)];
  const makam = MAKAMS[rng.weighted(o.makams)];
  const seen: Partial<Record<SectionKind, number>> = {};
  let bar = 0;
  let lift = 0;
  const sections = rng.pick(o.forms).split(' ').map((word): Section => {
    const [, letter, bars, up] = /^([A-Z])(\d+)(?:\+(\d))?$/.exec(word)!;
    const kind = LETTER[letter!]!;
    const turn = seen[kind] ?? 0;
    seen[kind] = turn + 1;
    lift += Number(up ?? 0);
    const s = { kind, turn, bar, bars: Number(bars), energy: Math.min(1, ENERGY[kind] + turn * 0.04), lift };
    bar += s.bars;
    return s;
  });
  return { seed, bpm, meter, makam, tonic: rng.int(o.tonic[0], o.tonic[1]), sections, bars: bar, swing: o.swing ?? 0, seconds: (bar * meter.steps * 15) / bpm };
}

export type Insert =
  | { type: 'amp'; drive: number; tone?: number }
  | { type: 'phaser'; rate: number; depth: number }
  | { type: 'wah'; rate: number }
  | { type: 'ensemble'; rate: number; depth: number; mix?: number; tremolo?: number }
  | { type: 'highpass' | 'lowpass'; hz: number }
  | { type: 'peak'; hz: number; q: number; db: number }
  | { type: 'shelf'; hz: number; db: number };

export interface TrackSpec {
  instrument: InstrumentId;
  /** Decibels. */
  gain: number;
  /** -1 left .. 1 right */
  pan?: number;
  /** 0..1 sends. */
  reverb?: number;
  echo?: number;
  /** 0..1: how far the bass drum pushes this track down. */
  duck?: number;
  inserts?: readonly Insert[];
}

export interface Track extends TrackSpec {
  notes: Note[];
}

export interface Score {
  seconds: number;
  /** Seconds that echoes and long strings may ring after the end. */
  tail: number;
  tracks: Track[];
  room: { seconds: number; size?: number; tone?: number; preDelay?: number };
  echo?: { seconds: number; feedback?: number; tone?: number };
  /** Bass drum times for ducking. */
  kicks?: number[];
  /** Fades the whole piece at its end over this many seconds. */
  fadeOut?: number;
}

/** A position inside the song in bars and sixteenths, turned into seconds with swing. */
export class SongBuilder {
  readonly plan: SongPlan;
  readonly rng: Rng;
  readonly tracks = new Map<string, Track>();
  /** Seconds per sixteenth. */
  readonly step: number;
  room: Score['room'] = { seconds: 1.8 };
  echo: Score['echo'];
  private readonly harmony = new Map<string, ChordSymbol[]>();

  constructor(plan: SongPlan) {
    this.plan = plan;
    this.rng = new SeededRng(`${plan.seed}:notes`);
    this.step = 15 / plan.bpm;
  }

  /** Independent random stream; the same name always gives the same values. */
  dice(name: string): Rng {
    return new SeededRng(`${this.plan.seed}:${name}`);
  }

  time(section: Section, step: number): number {
    const abs = section.bar * this.plan.meter.steps + step;
    const whole = Math.floor(abs);
    const late = whole % 2 ? this.plan.swing : 0;
    return (abs + late) * this.step;
  }

  track(id: string, spec: TrackSpec): Track {
    let t = this.tracks.get(id);
    if (!t) this.tracks.set(id, (t = { ...spec, notes: [] }));
    return t;
  }

  /** Chooses the chord loop of a kind of section once; every return of the section uses it again. */
  loop(kind: SectionKind, loop?: readonly ChordSymbol[]): ChordSymbol[] {
    let l = this.harmony.get(kind);
    if (!l) this.harmony.set(kind, (l = [...(loop ?? this.dice(`loop:${kind}`).pick(this.plan.makam.loops))]));
    return l;
  }

  chord(section: Section, bar: number): ChordSymbol {
    const l = this.loop(section.kind);
    // The last bar of a song and of its instrumental breaks comes home.
    if (section.kind === 'outro' && bar === section.bars - 1) return this.loop('verse')[0]!;
    return l[bar % l.length]!;
  }

  /** Key of a section as a MIDI number. */
  key(section: Section): number {
    return this.plan.tonic + section.lift;
  }

  finish(opts: { fadeOut?: number } = {}): Score {
    const tracks = [...this.tracks.values()].filter((t) => t.notes.length);
    for (const t of tracks) t.notes.sort((a, b) => a.t - b.t);
    const kicks = tracks.flatMap((t) => t.notes.filter((n) => n.hit?.startsWith('kick')).map((n) => n.t)).sort((a, b) => a - b);
    return { seconds: this.plan.seconds, tail: 3.5, tracks, room: this.room, echo: this.echo, kicks, ...opts };
  }
}
