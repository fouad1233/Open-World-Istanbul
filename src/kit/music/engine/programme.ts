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

/** A real recording, see public/music/README.md. */
export interface Recording {
  file: string;
  title: string;
  artist: string;
  seconds: number;
}

export interface StationProgram {
  id: string;
  styles: readonly SongStyle[];
  /** Played between the composed songs; `share` 0..1 of all songs, 0.5 when omitted. */
  records?: readonly Recording[];
  share?: number;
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
  file?: string;
  build(): Score;
}

/** Silence between two items. */
const GAP = 0.35;

export class Programme {
  private readonly items: ProgrammeItem[] = [];
  private readonly station: StationProgram;
  private readonly seed: string;
  private lastStyle = '';
  private deck: Recording[] = [];
  private lastRecord = '';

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

  /** Replaces a recording that cannot be played by a composed song of the same length. */
  compose(start: number): void {
    const i = this.items.findIndex((x) => x.start === start && x.file);
    const old = this.items[i];
    if (!old) return;
    const song = this.composed(old.index, start);
    this.items[i] = { ...song, seconds: old.seconds, build: () => ({ ...song.build(), seconds: Math.min(song.seconds, old.seconds), fadeOut: 3 }) };
  }

  private song(index: number, start: number): ProgrammeItem {
    const { records = [], share = 0.5 } = this.station;
    const rng = new SeededRng(`${this.seed}:${index}:record`);
    if (!records.length || rng.next() >= share) return this.composed(index, start);
    if (!this.deck.length) {
      this.deck = [...records].map((r) => [rng.next(), r] as const).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
      // No piece twice in a row where two rounds meet.
      if (this.deck.length > 1 && this.deck.at(-1)!.file === this.lastRecord) this.deck.reverse();
    }
    const { file, title, artist, seconds } = this.deck.pop()!;
    this.lastRecord = file;
    return { index, kind: 'song', start, seconds, title, artist, file, lines: [], build: () => ({ seconds, tail: 0, tracks: [], room: { seconds: 0.2 } }) };
  }

  private composed(index: number, start: number): ProgrammeItem {
    const seed = `${this.seed}:${index}`;
    const rng = new SeededRng(`${seed}:style`);
    const weights = Object.fromEntries(this.station.styles.map((s) => [s.id, s.weight * (s.id === this.lastStyle ? 0.35 : 1)]));
    const id = rng.weighted(weights);
    const style = this.station.styles.find((s) => s.id === id)!;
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
    const list = link ? station.links : station.slogans;
    // Walk through the list from a random place: no line comes back before the others had their turn.
    const pick = list[(((index - 1) / 2) * 3 + new SeededRng(this.seed).int(0, 99)) % list.length]!;
    const text = { tr: put(pick.tr), en: put(pick.en) };
    const seconds = link ? Math.min(11, Math.max(5.5, 2 + text.tr.length / 15)) : 5;
    return { index, kind: link ? 'link' : 'jingle', start, seconds, title: '', artist: '', lines: [{ at: link ? 0.8 : 1.6, text }], build: () => station.jingle(new SeededRng(`${station.id}:${link ? hash32(index) : 'jingle'}:${rng.int(0, 5)}`), seconds) };
  }
}
