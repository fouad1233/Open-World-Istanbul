/**
 * What a station sends: a recording, a second of silence, the presenter or a jingle, the next recording. One thing at a time.
 * The order depends only on the seed, so a station that was switched off has moved on when somebody comes back to it.
 */
import { SeededRng } from '@core/math/rng.ts';
import type { LocalText, Rng } from '@contracts';

/** A real recording: `public/music/<file>.mp3`, see the README there. */
export interface Recording {
  file: string;
  title: string;
  artist: string;
  seconds: number;
}

/** Records and presenter's lines for some hours of the day. */
export interface SpecialHours {
  /** Hours of the game's clock, 0..24; may run over midnight. */
  from: number;
  to: number;
  records: readonly Recording[];
  links: readonly LocalText[];
}

export interface StationProgram {
  id: string;
  records: readonly Recording[];
  /** Some seconds of a recording, heard between two songs and under the presenter. Without it nobody speaks. */
  sign?: Recording;
  /** The presenter. `{title}`, `{artist}` = the song before; `{nextTitle}`, `{nextArtist}` = the song that comes. */
  links?: readonly LocalText[];
  /** Spoken over the jingle. */
  slogans?: readonly LocalText[];
  /** 0..1, how loud the songs are; low where somebody talks over them. */
  level?: number;
  special?: SpecialHours;
}

export interface SpokenLine {
  /** Seconds after the start of the item. */
  at: number;
  text: LocalText;
}

export interface ProgrammeItem {
  index: number;
  kind: 'song' | 'jingle' | 'link';
  /** Second of the programme. */
  start: number;
  seconds: number;
  file: string;
  title: string;
  artist: string;
  lines: readonly SpokenLine[];
}

/** Seconds of silence after a song and after the presenter. */
export const BREATH = 1;
export const SHORT_BREATH = 0.5;
export const breath = (item: Pick<ProgrammeItem, 'kind'>): number => (item.kind === 'song' ? BREATH : SHORT_BREATH);

/** Share of the changes at which nobody speaks. */
const SILENT = 0.25;
/** The sign is heard alone for so long before somebody speaks over it, and once more afterwards. */
const LEAD = 1.4;
/** The same speed as the subtitles. */
export const speakingTime = (text: LocalText): number => Math.min(9, Math.max(3, text.tr.length / 14));

/** Cards from a shuffled pile: none comes back before all others had their turn, and none twice in a row. */
class Pile<T> {
  readonly #all: readonly T[];
  readonly #rng: Rng;
  #left: T[] = [];
  #last: T | undefined;

  constructor(all: readonly T[], rng: Rng) {
    this.#all = all;
    this.#rng = rng;
  }

  draw(): T {
    if (!this.#left.length) {
      this.#left = this.#all.map((card) => [this.#rng.next(), card] as const).sort((a, b) => a[0] - b[0]).map(([, card]) => card);
      if (this.#left.length > 1 && this.#left.at(-1) === this.#last) this.#left.reverse();
    }
    this.#last = this.#left.pop()!;
    return this.#last;
  }
}

export const within = (hour: number, { from, to }: Pick<SpecialHours, 'from' | 'to'>): boolean => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);

export class Programme {
  readonly #program: StationProgram;
  readonly #items: ProgrammeItem[] = [];
  readonly #rng: SeededRng;
  readonly #records: Pile<Recording>;
  readonly #links: Pile<LocalText>;
  readonly #slogans: Pile<LocalText>;
  readonly #special: { records: Pile<Recording>; links: Pile<LocalText> } | null;
  readonly #hour: () => number | null;
  /** The song that has been announced. */
  #next: Recording;

  /** `hour` = clock of the game for the special hours; asked whenever a song is chosen. */
  constructor(program: StationProgram, seed: number, hour: () => number | null = () => null) {
    this.#program = program;
    this.#hour = hour;
    this.#rng = new SeededRng(`${program.id}:${seed}`);
    const pile = <T>(name: string, cards: readonly T[]): Pile<T> => new Pile(cards, new SeededRng(`${program.id}:${seed}:${name}`));
    this.#records = pile('records', program.records);
    this.#links = pile('links', program.links ?? []);
    this.#slogans = pile('slogans', program.slogans ?? []);
    this.#special = program.special ? { records: pile('special', program.special.records), links: pile('special-links', program.special.links) } : null;
    this.#next = this.#choose();
  }

  item(index: number): ProgrammeItem {
    while (this.#items.length <= index) this.#items.push(this.#make(this.#items.length));
    return this.#items[index]!;
  }

  /** What is on at this second, or what comes next if it falls into a silence. An hour is about thirty items: walking is fine. */
  at(time: number): ProgrammeItem {
    let i = 0;
    while (this.item(i).start + this.item(i).seconds <= time) i++;
    return this.item(i);
  }

  #isSpecial(): boolean {
    const hour = this.#hour();
    return hour !== null && !!this.#program.special && within(hour, this.#program.special);
  }

  #choose(): Recording {
    return (this.#isSpecial() ? this.#special!.records : this.#records).draw();
  }

  #make(index: number): ProgrammeItem {
    const before = this.#items[index - 1], start = before ? before.start + before.seconds + breath(before) : 0;
    const { sign, links = [], slogans = [] } = this.#program;
    if (before?.kind === 'song' && sign && this.#rng.next() >= SILENT) {
      const link = links.length > 0 && (slogans.length === 0 || this.#rng.chance(0.6));
      if (link || slogans.length) return this.#talk(index, start, link, before, sign);
    }
    const { file, title, artist, seconds } = this.#next;
    this.#next = this.#choose();
    return { index, kind: 'song', start, seconds, file, title, artist, lines: [] };
  }

  #talk(index: number, start: number, link: boolean, before: ProgrammeItem, sign: Recording): ProgrammeItem {
    const next = this.#next, put = (s: string): string => s.replaceAll('{title}', before.title).replaceAll('{artist}', before.artist).replaceAll('{nextTitle}', next.title).replaceAll('{nextArtist}', next.artist);
    const line = (link ? (this.#isSpecial() ? this.#special!.links : this.#links) : this.#slogans).draw(), text = { tr: put(line.tr), en: put(line.en) };
    return { index, kind: link ? 'link' : 'jingle', start, seconds: Math.min(sign.seconds, LEAD + speakingTime(text) + LEAD), file: sign.file, title: '', artist: '', lines: [{ at: LEAD, text }] };
  }
}

/** Where in its programme a station stands when the clock starts: somewhere in the first half hour, never at the beginning of a song. */
export const programmeOffset = (station: string, seed: number): number => new SeededRng(`${station}:${seed}:offset`).range(30, 1800);
