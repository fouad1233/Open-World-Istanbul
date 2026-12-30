import { SliceDeck } from './slice-deck.ts';

export interface DeckEvents {
  /** The loaded piece is heard for the first time. */
  begin(): void;
  end(): void;
  /** The file cannot be played. */
  fail(): void;
}

/** One record player with a volume of its own. There is one per station, so two pieces can never sound at once. */
export interface Deck {
  /** Plays from second `at` as soon as enough of the file is here. */
  load(url: string, at: number): void;
  /** Something comes out of it at this moment. */
  readonly heard: boolean;
  /** Second of the piece. */
  readonly time: number;
  /** Second up to which the piece has arrived. */
  readonly arrived: number;
  /** The rest of the piece is in the buffer: the line is free for the next one. */
  readonly complete: boolean;
  /** Volume from `after` seconds from now on. */
  fade(to: number, seconds: number, after?: number): void;
  dispose(): void;
}

export const createDeck = (ctx: AudioContext, output: AudioNode, on: DeckEvents): Deck => typeof Audio === 'undefined' ? new SliceDeck(ctx, output, on) : new ElementDeck(ctx, output, on);

/** An audio element that streams the file. */
class ElementDeck implements Deck {
  readonly #ctx: AudioContext;
  readonly #on: DeckEvents;
  readonly #element = new Audio();
  readonly #source: MediaElementAudioSourceNode;
  readonly #volume: GainNode;
  #loaded = false;
  #begun = false;
  /** Waits for a click or a key: Safari wants one for every element that makes a sound. */
  #asking = false;

  constructor(ctx: AudioContext, output: AudioNode, on: DeckEvents) {
    this.#ctx = ctx;
    this.#on = on;
    this.#element.preload = 'auto';
    this.#element.addEventListener('playing', () => {
      if (this.#begun || !this.#loaded) return;
      this.#begun = true;
      this.#on.begin();
    });
    this.#element.addEventListener('ended', () => this.#on.end());
    this.#element.addEventListener('error', () => {
      if (this.#loaded) this.#on.fail();
    });
    this.#source = ctx.createMediaElementSource(this.#element);
    this.#volume = ctx.createGain();
    this.#source.connect(this.#volume).connect(output);
    ctx.addEventListener('statechange', this.#follow);
  }

  load(url: string, at: number): void {
    this.#begun = false;
    this.#loaded = true;
    this.#volume.gain.cancelScheduledValues(this.#ctx.currentTime);
    this.#volume.gain.setValueAtTime(0, this.#ctx.currentTime);
    this.#element.src = url;
    if (at > 0) this.#element.currentTime = at;
    this.#follow();
  }

  get heard(): boolean {
    const e = this.#element;
    return this.#begun && !e.paused && !e.seeking && e.readyState >= 3;
  }

  get time(): number {
    return this.#element.currentTime;
  }

  get arrived(): number {
    const { buffered } = this.#element;
    return buffered.length ? buffered.end(buffered.length - 1) : 0;
  }

  get complete(): boolean {
    return this.arrived > this.#element.duration - 1;
  }

  fade(to: number, seconds: number, after = 0): void {
    this.#volume.gain.setTargetAtTime(to, this.#ctx.currentTime + after, seconds / 3);
  }

  dispose(): void {
    this.#loaded = false;
    this.#listen(false);
    this.#ctx.removeEventListener('statechange', this.#follow);
    this.#element.pause();
    // Gives the buffer back.
    this.#element.removeAttribute('src');
    this.#element.load();
    this.#source.disconnect();
    this.#volume.disconnect();
  }

  /** The pause menu stops the audio clock; the element has its own. */
  readonly #follow = (): void => {
    if (this.#ctx.state !== 'running') this.#element.pause();
    else if (this.#loaded && !this.#asking) {
      this.#element.play().catch((e: unknown) => {
        if (this.#loaded && e instanceof DOMException && e.name === 'NotAllowedError') this.#listen(true);
      });
    }
  };

  #listen(on: boolean): void {
    this.#asking = on;
    for (const type of ['pointerdown', 'keydown'] as const) {
      if (on) window.addEventListener(type, this.#gesture);
      else window.removeEventListener(type, this.#gesture);
    }
  }

  readonly #gesture = (): void => {
    this.#listen(false);
    this.#follow();
  };
}
