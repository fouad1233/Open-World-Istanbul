/**
 * Main-thread side of a station: asks the worker for chunks and lines them up on the audio clock.
 *
 * All stations of one AudioContext share its clock: second `t` of the context is always the same second of the
 * programme, so a station has "moved on" when the listener returns to it. Requests are driven by finished chunks,
 * not by timers, so a background tab with throttled timers keeps playing.
 */
import type { LocalText, RadioStation } from '@contracts';
import { Reel } from './reel.ts';
import { programmeOffset, type Chunk, type ItemInfo, type ToWorker } from './protocol.ts';

/** Seconds of music kept ready. A tab may freeze this long without a gap. */
const AHEAD = 9;
/** Requests in flight; two let the worker work through without waiting for the main thread. */
const FLIGHT = 2;

export interface StationInfo {
  id: string;
  name: string;
  frequency: string;
  genre: LocalText;
  dj: LocalText;
  color: string;
  /** `() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })` */
  worker(): Worker;
}

export function createStation(info: StationInfo): RadioStation {
  const { worker, ...rest } = info;
  return { ...rest, start: (ctx, output, seed) => new StationPlayer(worker(), ctx, output, seed, info.id, new URL(`${import.meta.env.BASE_URL}music/`, document.baseURI).href) };
}

export class StationPlayer {
  private readonly worker: Worker;
  private readonly ctx: AudioContext;
  private readonly output: AudioNode;
  private readonly offset: number;
  private readonly reel: Reel | null;
  private readonly playing = new Set<AudioBufferSourceNode>();
  private items: ItemInfo[] = [];
  /** Context time up to which chunks are lined up. */
  private filled = 0;
  /** Context time at which the first chunk sounds. */
  private begin = Infinity;
  private flight = 0;
  private run = 0;
  /** Seconds aimed into the future; grows when the machine is too busy to keep up. */
  private lead = 0.6;
  private stopped = false;
  private readonly rate: number;

  constructor(worker: Worker, ctx: AudioContext, output: AudioNode, seed: number, id: string, folder?: string) {
    this.worker = worker;
    this.ctx = ctx;
    this.output = output;
    this.offset = programmeOffset(id, seed);
    // Higher device rates gain nothing audible and cost twice the work.
    this.rate = ctx.sampleRate > 48000 ? 48000 : ctx.sampleRate;
    worker.onmessage = (e: MessageEvent<Chunk>) => this.receive(e.data);
    this.reel = folder ? new Reel(ctx, output, folder, (item) => {
      this.items = this.items.filter((i) => i.start !== item.start);
      this.send({ type: 'lost', start: item.start });
      this.seek();
    }) : null;
    this.send({ type: 'open', seed, sampleRate: this.rate, bank: folder && `${folder}bank.bin` });
    this.seek();
  }

  private send(m: ToWorker): void {
    this.worker.postMessage(m);
  }

  /** Programme second that is heard now. */
  get time(): number {
    return this.ctx.currentTime + this.offset;
  }

  private seek(): void {
    this.run++;
    this.filled = 0;
    // Rendering the first chunks takes a moment.
    this.send({ type: 'seek', time: this.time + this.lead, run: this.run });
    this.lead = Math.min(4, this.lead * 1.6);
    this.flight = 1;
  }

  private receive(c: Chunk): void {
    if (this.stopped || c.run !== this.run) return;
    this.flight--;
    const at = c.time - this.offset;
    if (at < this.ctx.currentTime + 0.01) {
      // Too late: the tab slept or the machine was busy.
      if (at + c.left.length / this.rate < this.ctx.currentTime + 0.05) {
        this.seek();
        return;
      }
    }
    const buffer = this.ctx.createBuffer(2, c.left.length, this.rate);
    buffer.copyToChannel(c.left, 0);
    buffer.copyToChannel(c.right, 1);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.output);
    const skip = Math.max(0, this.ctx.currentTime + 0.01 - at);
    // Whole frames: neighbouring chunks meet without a click.
    source.start(Math.round((at + skip) * this.ctx.sampleRate) / this.ctx.sampleRate, skip);
    this.playing.add(source);
    source.onended = () => {
      source.disconnect();
      this.playing.delete(source);
      this.request();
    };
    this.filled = at + buffer.duration;
    if (this.begin === Infinity) this.begin = at + skip;
    if (this.items[this.items.length - 1]?.start !== c.item.start) this.items = [...this.items.slice(-2), c.item];
    this.request();
  }

  private request(): void {
    if (this.stopped) return;
    this.reel?.update(this.items, this.time);
    if (this.filled && this.filled < this.ctx.currentTime && this.flight > 0) {
      this.seek();
      return;
    }
    while (this.flight < FLIGHT && this.filled + this.flight - this.ctx.currentTime < AHEAD) {
      this.flight++;
      this.send({ type: 'more', run: this.run });
    }
  }

  /** What the listener hears at this moment; null until the first chunk sounds. */
  onAir(): (ItemInfo & { elapsed: number }) | null {
    if (this.ctx.currentTime < this.begin) return null;
    const now = this.time;
    this.reel?.update(this.items, now);
    const item = this.items.findLast((i) => i.start <= now) ?? this.items[0];
    return item ? { ...item, elapsed: now - item.start } : null;
  }

  ready(): boolean {
    return this.reel?.ready ?? true;
  }

  nowPlaying(): { title: string; artist: string } {
    const item = this.onAir();
    return { title: item?.title ?? '', artist: item?.artist ?? '' };
  }

  stop(): void {
    this.stopped = true;
    this.reel?.dispose();
    for (const s of this.playing) {
      s.onended = null;
      s.stop();
      s.disconnect();
    }
    this.playing.clear();
    this.worker.terminate();
  }
}
