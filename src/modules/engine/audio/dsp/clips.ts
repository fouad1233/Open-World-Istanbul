import type { JobService } from '@contracts';
import type { SoundId } from '@contracts/ext/audio.ts';
import { recipes } from '../recipes/index.ts';
import { ready, recording } from '../samples/library.ts';
import { PACK } from '../samples/pack.ts';

/** A piece of a buffer, in seconds. */
export interface Cut { buffer: AudioBuffer; at: number; length: number }

/** Above everything of the map (up to 90): a sound that is asked for now is wanted now. */
const URGENT = 150;
const RATES = new Map(Object.values(PACK).map((p) => [p.file, p.rate]));
/** Files are called `pack-<group>` (computed) and `real-<group>[-<quality>]` (recorded). What the first minute needs comes first. */
const GROUPS = ['near', 'city', 'wide', 'fight', 'home'], group = (file: string): number => GROUPS.indexOf(file.split('-')[1]!);
const ORDER = [...RATES.keys()].sort((a, b) => group(a) - group(b));

/**
 * The computed sounds as pieces of a few files made by `tools/sounds/pack.mjs`, where recordings take the place of computed sounds. Only where a file is missing or cannot be read a worker
 * draws the sound from its recipe.
 */
export class Clips {
  readonly #ctx: BaseAudioContext;
  readonly #jobs: JobService | undefined;
  readonly #drawn = new Map<string, Cut | null>();
  readonly #lost = new Set<string>();

  constructor(ctx: BaseAudioContext, jobs?: JobService) {
    this.#ctx = ctx;
    this.#jobs = jobs;
  }

  get megabytes(): number {
    let bytes = 0;
    for (const [file] of RATES) bytes += sizeOf(ready(this.#ctx, file));
    for (const c of this.#drawn.values()) bytes += sizeOf(c?.buffer ?? null);
    return bytes / 1e6;
  }

  /** Loads all files, one after the other. */
  async warm(): Promise<void> {
    for (const file of ORDER) await this.#file(file);
  }

  /** The piece if it is ready, otherwise it is fetched. */
  peek(id: string, variant: number): Cut | null {
    const p = PACK[id], buffer = p && ready(this.#ctx, p.file);
    if (buffer) return cut(buffer, p.takes[variant % p.takes.length]!);
    const drawn = this.#drawn.get(`${id}/${variant}`);
    if (drawn) return drawn;
    if (p && !this.#lost.has(p.file)) void this.#file(p.file);
    else void this.#draw(id, variant);
    return null;
  }

  async load(id: string, variant: number): Promise<Cut> {
    const p = PACK[id], buffer = p && (await this.#file(p.file)), made = buffer ? cut(buffer, p.takes[variant % p.takes.length]!) : await this.#draw(id, variant);
    if (!made) throw new Error(`no sound for "${id}"`);
    return made;
  }

  #file(file: string): Promise<AudioBuffer | null> {
    return recording(this.#ctx, file, RATES.get(file)).catch(() => {
      this.#lost.add(file);
      return null;
    });
  }

  async #draw(id: string, variant: number): Promise<Cut | null> {
    const key = `${id}/${variant}`, known = this.#drawn.get(key);
    if (known !== undefined || !recipes[id as SoundId]?.draw) return known ?? null;
    this.#drawn.set(key, null);
    const { channels, sampleRate } = this.#jobs ? await this.#jobs.run('audio/bake', { id, variant }, { priority: URGENT }) : (await import('./bake.ts')).bake(id, variant);
    const buffer = this.#ctx.createBuffer(channels.length, channels[0]!.length, sampleRate);
    channels.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i));
    const made = { buffer, at: 0, length: buffer.duration };
    this.#drawn.set(key, made);
    return made;
  }
}

const cut = (buffer: AudioBuffer, [at, length]: readonly [number, number]): Cut => ({ buffer, at, length });
const sizeOf = (b: AudioBuffer | null): number => (b ? b.length * b.numberOfChannels * 4 : 0);
