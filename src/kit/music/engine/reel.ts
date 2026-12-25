/** Plays the recordings of a station: one audio element that streams the file and follows the programme clock. */
import type { ItemInfo } from './protocol.ts';

/** Seconds before its start at which a recording begins to load. */
const EARLY = 7;
/** Seconds the element may be off before it jumps; every jump costs a gap. */
const DRIFT = 1.2;
/** Seconds between two jumps, so that a slow line can fill its buffer. */
const PATIENCE = 6;

export class Reel {
  private readonly folder: string;
  private readonly failed: (item: ItemInfo) => void;
  private readonly ctx: AudioContext;
  private readonly output: AudioNode;
  private element: HTMLAudioElement | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private item: ItemInfo | null = null;
  private asked = false;
  private jumped = -Infinity;
  private waiting = false;

  /** `failed` is called when a file cannot be played; the station then composes something in its place. */
  constructor(ctx: AudioContext, output: AudioNode, folder: string, failed: (item: ItemInfo) => void) {
    this.ctx = ctx;
    this.output = output;
    this.folder = folder;
    this.failed = failed;
    ctx.addEventListener('statechange', this.follow);
  }

  update(items: readonly ItemInfo[], time: number): void {
    const next = items.find((i) => i.file && time > i.start - EARLY && time < i.start + i.seconds) ?? null;
    if (next?.start !== this.item?.start) this.load(next);
    const { element, item } = this;
    if (!element || !item || element.ended || this.ctx.state !== 'running') return;
    const at = time - item.start;
    if (at < 0 || element.readyState < 1) return;
    if (Math.abs(element.currentTime - at) > DRIFT && time - this.jumped > PATIENCE) {
      this.jumped = time;
      // The jump itself takes a moment.
      element.currentTime = Math.min(item.seconds, at + 0.15);
    }
    if (element.paused && !this.asked && !this.waiting) this.play(element);
  }

  dispose(): void {
    this.ctx.removeEventListener('statechange', this.follow);
    this.listen(false);
    this.load(null);
    this.source?.disconnect();
    this.element = null;
  }

  private load(item: ItemInfo | null): void {
    this.item = item;
    this.jumped = -Infinity;
    this.asked = false;
    if (!item) {
      this.element?.pause();
      // Gives the buffer back.
      this.element?.removeAttribute('src');
      this.element?.load();
      return;
    }
    if (!this.element) {
      this.element = new Audio();
      this.element.preload = 'auto';
      this.element.addEventListener('error', () => {
        const lost = this.item;
        if (!lost || !this.element?.getAttribute('src')) return;
        this.load(null);
        this.failed(lost);
      });
      this.source = this.ctx.createMediaElementSource(this.element);
      this.source.connect(this.output);
    }
    this.element.src = `${this.folder}${item.file}.mp3`;
  }

  private play(element: HTMLAudioElement): void {
    this.asked = true;
    element.play().then(
      () => { this.asked = false; },
      (e: unknown) => {
        this.asked = false;
        // Safari wants a click or a key for every element that makes a sound.
        if (e instanceof DOMException && e.name === 'NotAllowedError') this.listen(true);
      },
    );
  }

  private listen(on: boolean): void {
    this.waiting = on;
    for (const type of ['pointerdown', 'keydown'] as const) {
      if (on) window.addEventListener(type, this.gesture);
      else window.removeEventListener(type, this.gesture);
    }
  }

  private readonly gesture = (): void => {
    this.listen(false);
    if (this.element && this.item) this.play(this.element);
  };

  /** The pause menu stops the audio clock; the element has its own. */
  private readonly follow = (): void => {
    if (this.ctx.state !== 'running') this.element?.pause();
  };
}
