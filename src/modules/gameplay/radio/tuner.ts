/** The `radio` service: list of stations, what is tuned in, what every vehicle was tuned to. */
import type { GameContext, Point3, RadioService, RadioStation, Unsubscribe } from '@contracts';
import type { RadioSpeaker, WheelEntry } from '@contracts/ext/radio.ts';
import { defaultStation, step } from './choice.ts';
import type { Receiver } from './receiver.ts';
import type { Speakers, SpeakerKind } from './speakers.ts';

export class Tuner implements RadioService {
  readonly stations: readonly WheelEntry[];
  readonly ids: readonly string[];
  private station: string | null = null;
  private vehicle: number | null = null;
  private readonly memory = new Map<number, string | null>();
  private readonly handlers = new Set<(id: string | null) => void>();
  private readonly ctx: GameContext;
  private readonly receiver: Receiver;
  private readonly speakers: Speakers;

  constructor(ctx: GameContext, stations: Iterable<RadioStation>, receiver: Receiver, speakers: Speakers) {
    this.ctx = ctx;
    this.receiver = receiver;
    this.speakers = speakers;
    this.stations = [...stations].map(({ id, name, frequency, color, genre, dj }) => ({ id, name, frequency, color, genre, dj })).sort((a, b) => Number(a.frequency) - Number(b.frequency));
    this.ids = this.stations.map((s) => s.id);
  }

  get current(): string | null {
    return this.station;
  }

  wheel(): readonly WheelEntry[] {
    return this.stations;
  }

  tune(id: string | null): void {
    if (id !== null && !this.ids.includes(id)) throw new Error(`Unknown radio station "${id}"`);
    if (this.vehicle !== null) this.memory.set(this.vehicle, id);
    this.set(id);
  }

  next(by: 1 | -1 = 1): void {
    this.tune(step(this.ids, this.station, by));
  }

  /** Between two songs the presenter is on: station and genre stand in for title and artist. */
  nowPlaying(): { title: string; artist: string } | null {
    const s = this.stations.find((x) => x.id === this.station);
    const now = s && this.receiver.onAir;
    if (!now) return null;
    if (now.title) return { title: now.title, artist: now.artist };
    const lang = this.ctx.settings.get('language');
    return { title: s.genre[lang], artist: s.dj[lang] };
  }

  onChange(handler: (id: string | null) => void): Unsubscribe {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  speaker(station: string, position: Point3, kind: SpeakerKind): RadioSpeaker {
    return this.speakers.play(station, position, kind);
  }

  /** The player gets in: the radio is as this car was left. */
  enter(vehicle: number): void {
    this.vehicle = vehicle;
    if (!this.memory.has(vehicle)) this.memory.set(vehicle, defaultStation(vehicle, this.ids));
    this.set(this.memory.get(vehicle)!, true);
  }

  leave(): void {
    this.vehicle = null;
    this.set(null);
  }

  forget(vehicle: number): void {
    this.memory.delete(vehicle);
  }

  remembered(vehicle: number): string | null | undefined {
    return this.memory.get(vehicle);
  }

  private set(id: string | null, calm = false): void {
    if (id === this.station) return;
    const up = this.ids.indexOf(id ?? '') >= this.ids.indexOf(this.station ?? '');
    this.station = id;
    this.receiver.tune(id, up, calm);
    this.ctx.events.emit('radio:changed', { station: id });
    for (const h of this.handlers) h(id);
  }
}
