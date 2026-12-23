/**
 * The endless programme of a station: songs, jingles and spoken links one after another. The order depends only
 * on the seed, so anybody can ask "what is on at second 5000" without playing the first 4999.
 */
import { hash32, SeededRng } from '@core/math/rng.ts';
import type { LocalText, Rng } from '@contracts';
import { planSong, SongBuilder, type PlanOptions, type Score } from '../compose/song.ts';
import { inventArtist, inventTitle, type Lexicon } from '../theory/names.ts';

export interface SongStyle {
  id: string;
  weight: number;
  plan: PlanOptions;
  /** Fills the tracks; `song.plan` holds tempo, key and form. */
  arrange(song: SongBuilder): Score;
}

export interface SpokenLine {
  /** Seconds after the start of the item. */
  at: number;
  text: LocalText;
}

export interface StationProgram {
  id: string;
  styles: readonly SongStyle[];
  lexicon: Lexicon;
  /** Five seconds or so of station sound; also the bed under spoken links. */
  jingle(rng: Rng, seconds: number): Score;
  /** `{title}`, `{artist}` = the song before; `{nextTitle}`, `{nextArtist}` = the song that comes. */
  links: readonly LocalText[];
  slogans: readonly LocalText[];
  /** Decibels added before the programme limiter, so that all stations are equally loud. */
  gain: number;
  /** Colour of the whole station. */
  master?: {
    /** Upper limit in Hz: old tape, small transmitter. */
    lowpass?: number;
    /** Tape speed error in milliseconds. */
    wow?: number;
    /** 0..1 soft saturation. */
    warmth?: number;
    /** High shelf from 4.5 kHz, in decibels. */
    air?: number;
    /** Decibels at 350 Hz, where many instruments pile up. */
    body?: number;
    /** 1 = as mixed, 1.4 = wide. */
    width?: number;
  };
}

export interface ProgrammeItem {
  index: number;
  kind: 'song' | 'jingle' | 'link';
  start: number;
  seconds: number;
  title: string;
  artist: string;
  lines: SpokenLine[];
  build(): Score;
}

/** Silence between two items. */
const GAP = 0.35;

export class Programme {
  private readonly items: ProgrammeItem[] = [];
  private readonly station: StationProgram;
  private readonly seed: string;
  private lastStyle = '';

  constructor(station: StationProgram, seed: number) {
    this.station = station;
    this.seed = `${station.id}:${seed}`;
  }

  item(index: number): ProgrammeItem {
    while (this.items.length <= index) this.items.push(this.make(this.items.length));
    return this.items[index]!;
  }

  at(time: number): ProgrammeItem {
    let i = 0;
    // Items are found by walking; an hour is about thirty of them.
    while (this.item(i).start + this.item(i).seconds + GAP <= time) i++;
    return this.item(i);
  }

  /** Even items are songs; between them comes a jingle or a link. */
  private make(index: number): ProgrammeItem {
    const before = this.items[index - 1];
    const start = before ? before.start + before.seconds + GAP : 0;
    return index % 2 === 0 ? this.song(index, start) : this.talk(index, start);
  }

  private names(index: number): { title: string; artist: string } {
    const rng = new SeededRng(`${this.seed}:${index}:name`);
    return { title: inventTitle(rng, this.station.lexicon), artist: inventArtist(rng, this.station.lexicon) };
  }

  private song(index: number, start: number): ProgrammeItem {
    const seed = `${this.seed}:${index}`;
    const rng = new SeededRng(`${seed}:style`);
    const weights = Object.fromEntries(this.station.styles.map((s) => [s.id, s.weight * (s.id === this.lastStyle ? 0.35 : 1)]));
    const style = this.station.styles.find((s) => s.id === rng.weighted(weights))!;
    this.lastStyle = style.id;
    const plan = planSong(seed, style.plan);
    return { index, kind: 'song', start, seconds: plan.seconds, ...this.names(index), lines: [], build: () => style.arrange(new SongBuilder(plan)) };
  }

  private talk(index: number, start: number): ProgrammeItem {
    const rng = new SeededRng(`${this.seed}:${index}:talk`);
    const link = rng.chance(0.55);
    const { station } = this;
    const last = this.names(index - 1);
    const next = this.names(index + 1);
    const put = (s: string): string => s.replace('{title}', last.title).replace('{artist}', last.artist).replace('{nextTitle}', next.title).replace('{nextArtist}', next.artist);
    const pick = rng.pick(link ? station.links : station.slogans);
    const text = { tr: put(pick.tr), en: put(pick.en) };
    const seconds = link ? Math.min(11, Math.max(5.5, 2 + text.tr.length / 15)) : 5;
    return { index, kind: link ? 'link' : 'jingle', start, seconds, title: '', artist: '', lines: [{ at: link ? 0.8 : 1.6, text }], build: () => station.jingle(new SeededRng(`${station.id}:${link ? hash32(index) : 'jingle'}:${rng.int(0, 5)}`), seconds) };
  }
}

/** Where in its programme a station stands when the clock starts: never at the beginning of a song. */
export function programmeOffset(stationId: string, seed: number): number {
  return new SeededRng(`${stationId}:${seed}:offset`).range(15, 900);
}
