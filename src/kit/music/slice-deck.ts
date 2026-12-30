import type { Deck, DeckEvents } from './deck.ts';
import { readFrames, type Mp3 } from './mp3.ts';

/** Frames decoded at a time (10 s at 44.1 kHz), and how many before them only so that the decoder knows what they build on. */
const SLICE = 383, LEAD = 10;
/** Seconds that lie ready. */
const AHEAD = 12;

interface Playing { source: AudioBufferSourceNode; /** Of the clock. */ when: number; /** Second of the piece. */ from: number; seconds: number }

/**
 * A record player for systems without audio elements (the program without a browser, `native/`): slices of the file, decoded one after the other and
 * joined to the sample. A whole song would take 90 MB of memory, two slices take 8.
 */
export class SliceDeck implements Deck {
  readonly #ctx: AudioContext;
  readonly #on: DeckEvents;
  readonly #volume: GainNode;
  #playing: Playing[] = [];
  /** Counts the pieces: what arrives for an older one is thrown away. */
  #turn = 0;
  #file: Uint8Array | null = null;
  #frames: Mp3 | null = null;
  #next = 0;
  #busy = false;
  #begun = false;

  constructor(ctx: AudioContext, output: AudioNode, on: DeckEvents) {
    this.#ctx = ctx;
    this.#on = on;
    this.#volume = ctx.createGain();
    this.#volume.connect(output);
  }

  load(url: string, at: number): void {
    const turn = this.#clear();
    this.#volume.gain.cancelScheduledValues(this.#ctx.currentTime);
    this.#volume.gain.setValueAtTime(0, this.#ctx.currentTime);
    void (async () => {
      try {
        const answer = await fetch(url);
        if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
        const file = new Uint8Array(await answer.arrayBuffer()), frames = readFrames(file);
        if (!frames) throw new Error(`${url}: no MP3`);
        if (turn !== this.#turn) return;
        this.#file = file;
        this.#frames = frames;
        this.#next = Math.min(Math.floor(at / frames.frame), frames.starts.length - 2);
        await this.#fill(turn);
      } catch {
        if (turn === this.#turn) this.#on.fail();
      }
    })();
  }

  get #now(): Playing | undefined {
    const t = this.#ctx.currentTime;
    return this.#playing.findLast((p) => p.when <= t) ?? this.#playing[0];
  }

  get heard(): boolean {
    const now = this.#now, t = this.#ctx.currentTime;
    return this.#begun && this.#ctx.state === 'running' && !!now && t >= now.when && t < now.when + now.seconds;
  }

  get time(): number {
    const now = this.#now;
    return now ? now.from + Math.min(Math.max(this.#ctx.currentTime - now.when, 0), now.seconds) : 0;
  }

  get arrived(): number {
    return this.#frames ? (this.#frames.starts.length - 1) * this.#frames.frame : 0;
  }

  get complete(): boolean {
    return this.#frames !== null;
  }

  fade(to: number, seconds: number, after = 0): void {
    this.#volume.gain.setTargetAtTime(to, this.#ctx.currentTime + after, seconds / 3);
  }

  dispose(): void {
    this.#clear();
    this.#volume.disconnect();
  }

  #clear(): number {
    for (const { source } of this.#playing) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.#playing = [];
    this.#file = this.#frames = null;
    this.#begun = this.#busy = false;
    return ++this.#turn;
  }

  /** Decodes until enough lies ready. */
  async #fill(turn: number): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    const { starts, frame } = this.#frames!, last = starts.length - 1;
    while (this.#next < last) {
      const end = this.#playing.at(-1), until = end ? end.when + end.seconds : 0;
      if (until > this.#ctx.currentTime + AHEAD) break;
      const from = this.#next, to = Math.min(from + SLICE, last), seconds = (to - from) * frame;
      const buffer = await this.#ctx.decodeAudioData(this.#file!.slice(starts[Math.max(0, from - LEAD)], starts[to]).buffer);
      if (turn !== this.#turn) return;
      const source = this.#ctx.createBufferSource(), when = Math.max(until, this.#ctx.currentTime + 0.03);
      source.buffer = buffer;
      source.connect(this.#volume);
      // Counted from the end: a decoder may leave out frames at the beginning whose data it misses.
      source.start(when, Math.max(0, buffer.duration - seconds), seconds);
      const piece: Playing = { source, when, from: from * frame, seconds };
      source.onended = () => this.#ended(turn, piece);
      this.#playing.push(piece);
      this.#next = to;
      if (!this.#begun) {
        this.#begun = true;
        this.#on.begin();
      }
    }
    this.#busy = false;
  }

  #ended(turn: number, piece: Playing): void {
    if (turn !== this.#turn) return;
    piece.source.disconnect();
    const last = this.#playing.at(-1) === piece;
    // The last one stays: the next is joined to its end.
    this.#playing = last ? [piece] : this.#playing.slice(this.#playing.indexOf(piece) + 1);
    if (last && this.#next >= this.#frames!.starts.length - 1) return this.#on.end();
    this.#fill(turn).catch(() => turn === this.#turn && this.#on.fail());
  }
}
