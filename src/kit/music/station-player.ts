/** Plays the programme of a station: one piece after the other, the next one fetched ahead. Also the band in a room and the musicians on a pavement. */
import type { RadioStation, SynthFactory } from '@contracts';
import type { OnAir, StationVoice } from '@contracts/ext/radio.ts';
import { createDeck, type Deck } from './deck.ts';
import { breath, Programme, programmeOffset, speakingTime, type ProgrammeItem, type Recording, type StationProgram } from './programme.ts';
import { Shelf } from './shelf.ts';

/** Seconds without a sound and without new data after which a piece is given up. */
const GIVE_UP = 9;
/** Seconds before another piece is tried when a file fails at once: offline the station would run through its whole programme otherwise. */
const RETRY = 1.5;
/** The next song is fetched when the line is free, at the latest so many seconds before the end; not for a car that only passes by. */
const AHEAD = 75, PASSING = 25;
/** Who tunes in shortly before the end of a song hears the next one from its beginning. */
const TOO_LATE = 20;
/** Loudness of the jingle, and of the same music under the presenter; while the browser really speaks the desk takes off another 8 dB. */
const JINGLE = 0.8, UNDER_VOICE = 0.4;

export class StationPlayer implements StationVoice {
  readonly #ctx: AudioContext;
  readonly #program: StationProgram;
  readonly #programme: Programme;
  readonly #deck: Deck;
  readonly #shelf: Shelf;
  readonly #watcher: ReturnType<typeof setInterval>;
  /** Songs whose files are in memory, the latest last: they fill in when the line is dead. */
  readonly #spare: Recording[] = [];
  #item: ProgrammeItem;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Context time of the first sound; NaN until then. */
  #first = NaN;
  /** Between two pieces. */
  #resting = false;
  /** Context time since which something should be heard but is not, though nothing more arrives. */
  #silent: number;
  #arrived = 0;

  constructor(ctx: AudioContext, output: AudioNode, program: StationProgram, seed: number, hour?: () => number | null) {
    this.#ctx = ctx;
    this.#program = program;
    this.#programme = new Programme(program, seed, hour);
    this.#shelf = new Shelf(new URL(`${import.meta.env.BASE_URL}music/`, document.baseURI).href);
    this.#deck = createDeck(ctx, output, { begin: () => this.#begin(), end: () => this.#end(), fail: () => this.#failed() });
    this.#silent = ctx.currentTime;
    const time = ctx.currentTime + programmeOffset(program.id, seed), now = this.#programme.at(time), at = time - now.start;
    this.#item = now;
    if (now.kind === 'song' && now.seconds - at > TOO_LATE) this.#play(now, Math.max(0, at));
    else this.#play(this.#song(now.index + 1), 0);
    this.#watcher = setInterval(() => this.#watch(), 500);
  }

  /** What the listener hears; null until the first sound. */
  onAir(): OnAir | null {
    if (!this.#started) return null;
    const { kind, title, artist, seconds, lines } = this.#item;
    return { kind, title, artist, seconds, lines, elapsed: this.#resting ? seconds : this.#deck.time };
  }

  ready(): boolean {
    return this.#resting || this.#deck.heard;
  }

  nowPlaying(): { title: string; artist: string } {
    return { title: this.#started ? this.#item.title : '', artist: this.#started ? this.#item.artist : '' };
  }

  stop(): void {
    clearInterval(this.#watcher);
    clearTimeout(this.#timer);
    this.#deck.dispose();
    this.#shelf.keep([]);
  }

  get #started(): boolean {
    return !Number.isNaN(this.#first);
  }

  /** The first song from this place of the programme on. */
  #song(index: number): ProgrammeItem {
    const item = this.#programme.item(index);
    return item.kind === 'song' ? item : this.#programme.item(index + 1);
  }

  #play(item: ProgrammeItem, at: number): void {
    this.#item = item;
    this.#resting = false;
    this.#silent = this.#ctx.currentTime;
    this.#arrived = 0;
    this.#deck.load(this.#shelf.take(item.file), at);
  }

  #begin(): void {
    if (!this.#started) this.#first = this.#ctx.currentTime;
    const { kind, lines, seconds } = this.#item, { level = 1 } = this.#program;
    if (kind === 'song') {
      this.#deck.fade(level, this.#deck.time > 1 ? 0.3 : 0.02);
      return;
    }
    const voice = lines[0]!;
    this.#deck.fade(JINGLE, 0.02);
    this.#deck.fade(UNDER_VOICE, 0.35, voice.at - 0.35);
    this.#deck.fade(JINGLE, 0.35, voice.at + speakingTime(voice.text));
    this.#deck.fade(0, 0.7, seconds - 0.7);
    this.#cut();
  }

  /** The sign is longer than most of what is said over it. The pause menu may have held it up: then wait for the rest. */
  #cut(): void {
    const left = this.#item.seconds - this.#deck.time;
    if (left > 0.05) this.#timer = setTimeout(() => this.#cut(), left * 1000);
    else this.#end();
  }

  #end(): void {
    clearTimeout(this.#timer);
    if (this.#resting) return;
    this.#resting = true;
    const next = this.#programme.item(this.#item.index + 1);
    this.#timer = setTimeout(() => this.#play(next, 0), breath(this.#item) * 1000);
  }

  #failed(): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#lost(), RETRY * 1000);
  }

  /** A piece does not come: another one out of memory, or the next of the programme. */
  #lost(): void {
    const spare = this.#spare.find((r) => r.file !== this.#item.file && this.#shelf.has(r.file));
    if (spare) this.#play({ ...this.#item, ...spare, kind: 'song', lines: [] }, 0);
    else this.#play(this.#song(this.#item.index + 1), 0);
  }

  #watch(): void {
    const { arrived } = this.#deck;
    // A slow line may take its time as long as something comes.
    if (this.#ctx.state !== 'running' || this.ready() || arrived > this.#arrived) this.#silent = this.#ctx.currentTime;
    else if (this.#ctx.currentTime - this.#silent > GIVE_UP) return this.#lost();
    this.#arrived = arrived;
    const free = this.#deck.complete && this.#ctx.currentTime - this.#first > PASSING;
    if (!this.#started || this.#item.kind !== 'song' || (!free && this.#item.seconds - this.#deck.time > AHEAD)) return;
    const { sign } = this.#program, next = this.#song(this.#item.index + 1);
    if (sign) this.#shelf.order(sign.file);
    this.#shelf.order(next.file);
    if (this.#shelf.has(next.file) && this.#spare.at(-1)?.file !== next.file) {
      this.#spare.push(next);
      if (this.#spare.length > 2) this.#spare.shift();
      this.#shelf.keep([...this.#spare.map((r) => r.file), this.#item.file, ...(sign ? [sign.file] : [])]);
    }
  }
}

/** A station of the radio: what the dial shows and what it sends. */
export type Station = Omit<RadioStation, 'start' | 'watchScene'> & StationProgram;

export function createStation(station: Station): RadioStation {
  let hour: () => number | null = () => null;
  const { id, name, frequency, genre, dj, color } = station;
  return {
    id, name, frequency, genre, dj, color,
    watchScene: (scene) => void (hour = () => scene()?.hour ?? null),
    start: (ctx, output, seed) => new StationPlayer(ctx, output, station, seed, () => hour()),
  };
}

/** The same without a radio: music from one spot of the world. */
export const liveMusic = (program: StationProgram): SynthFactory => (ctx, output) => {
  const music = new StationPlayer(ctx, output, program, 7);
  return { stop: (when) => void setTimeout(() => music.stop(), Math.max(0, when - ctx.currentTime) * 1000) };
};
