import type { JobService } from '@contracts';
import type { SoundId } from '@contracts/ext/audio.ts';
import { recipes } from '../recipes/index.ts';
import { cutTake, isRecorded } from '../samples/library.ts';
import type { Baked } from './bake.ts';
import { normalise } from './level.ts';

/** Drawn loops that nobody plays are thrown away above this size; one-shots stay. */
const KEEP_BYTES = 40e6;

interface Clip { buffer: AudioBuffer | null; pending: Promise<AudioBuffer> | null; used: number; loop: boolean }

/** Drawn sounds as `AudioBuffer`s, made in workers when somebody asks for them. */
export class Clips {
  readonly #ctx: BaseAudioContext;
  readonly #jobs: JobService | undefined;
  readonly #clips = new Map<string, Clip>();
  #bytes = 0;
  #clock = 0;

  constructor(ctx: BaseAudioContext, jobs?: JobService) {
    this.#ctx = ctx;
    this.#jobs = jobs;
  }

  get megabytes(): number {
    return this.#bytes / 1e6;
  }

  /** The buffer if it is ready, otherwise its making starts. */
  peek(id: string, variant: number): AudioBuffer | null {
    const clip = this.#clips.get(`${id}/${variant}`);
    if (clip?.buffer) {
      clip.used = ++this.#clock;
      return clip.buffer;
    }
    void this.load(id, variant).catch(() => {});
    return null;
  }

  load(id: string, variant: number, priority = 5): Promise<AudioBuffer> {
    const key = `${id}/${variant}`;
    let clip = this.#clips.get(key);
    if (!clip) this.#clips.set(key, (clip = { buffer: null, pending: null, used: 0, loop: !!recipes[id as SoundId]?.loop }));
    clip.used = ++this.#clock;
    if (clip.buffer) return Promise.resolve(clip.buffer);
    const target = clip;
    return (clip.pending ??= this.#bake(id, variant, priority).then(
      (baked) => {
        const b = this.#ctx.createBuffer(baked.channels.length, baked.channels[0]!.length, baked.sampleRate);
        baked.channels.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
        target.buffer = b;
        target.pending = null;
        this.#bytes += sizeOf(b);
        this.#trim();
        return b;
      },
      (error: unknown) => {
        this.#clips.delete(key);
        throw error;
      },
    ));
  }

  async #bake(id: string, variant: number, priority: number): Promise<Baked> {
    if (isRecorded(id)) {
      const { channels, sampleRate } = await cutTake(this.#ctx, id, variant), { level } = recipes[id as SoundId]!;
      if (this.#jobs) return { sampleRate, channels: await this.#jobs.run('audio/level', { channels, sampleRate, level }, { priority, transfer: channels.map((c) => c.buffer) }) };
      normalise(channels, sampleRate, level, false);
      return { channels, sampleRate };
    }
    if (this.#jobs) return this.#jobs.run('audio/bake', { id, variant }, { priority });
    return (await import('./bake.ts')).bake(id, variant);
  }

  /** A playing source keeps its buffer alive by itself, so dropping one here is always safe. */
  #trim(): void {
    if (this.#bytes <= KEEP_BYTES) return;
    const loops = [...this.#clips].filter(([, c]) => c.loop && c.buffer).sort((a, b) => a[1].used - b[1].used);
    for (const [key, clip] of loops.slice(0, -4)) {
      if (this.#bytes <= KEEP_BYTES) return;
      this.#bytes -= sizeOf(clip.buffer!);
      this.#clips.delete(key);
    }
  }
}

const sizeOf = (b: AudioBuffer): number => b.length * b.numberOfChannels * 4;
