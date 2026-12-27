import { DataArrayTexture, FloatType, NearestFilter, RGBAFormat } from 'three/webgpu';
import type { PlantBlocks } from '@contracts/ext/vegetation.ts';
import { BLOCK } from './instance.ts';
import { reach } from './reach.ts';

/** States of a block besides 0 = empty or hidden and 1 = stands: it fades in, it is next to do so. */
export const COMES = 2, WAITS = 3;

const LAYER = BLOCK * BLOCK * 4;

/** One layer holds 64 blocks of 64 plants; a block is one row of it. */
export function blockTexture(data: Float32Array, layers: number, name: string): DataArrayTexture {
  const t = new DataArrayTexture(data as Float32Array<ArrayBuffer>, BLOCK, BLOCK, layers);
  t.name = name;
  t.format = RGBAFormat;
  t.type = FloatType;
  t.magFilter = t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** All plants of the loaded tiles, in blocks that come and go with their tile. The processor and the graphics card read the same numbers. */
export class PlantPool {
  readonly capacity: number;
  readonly texture: DataArrayTexture;
  readonly data: Float32Array;
  /** Middle x, y, z and radius as in `PlantBlocks.bounds`, then `reach` of the lowest rank for a distance of 1. */
  readonly bounds: Float32Array;
  /** 0 = empty or hidden, 1 = stands, `COMES`, `WAITS`. */
  readonly shown: Uint8Array;
  /** Every block in use lies below this number. */
  end = 0;
  /** Counts changes, so lists know when they are old. */
  version = 0;
  plants = 0;
  /** Blocks that found no room. */
  lost = 0;
  #wave = 0;
  #waits = false;
  #seen = -Infinity;
  readonly #free: number[];
  #used = 0;

  constructor(layers: number) {
    this.capacity = layers * BLOCK;
    this.data = new Float32Array(layers * LAYER).fill(-1);
    this.bounds = new Float32Array(this.capacity * 5);
    this.shown = new Uint8Array(this.capacity);
    this.texture = blockTexture(this.data, layers, 'plants');
    this.#free = Array.from({ length: this.capacity }, (_, i) => this.capacity - 1 - i);
  }

  get used(): number {
    return this.#used;
  }

  add(blocks: PlantBlocks): number[] {
    const n = blocks.bounds.length / 5, out: number[] = [];
    for (let i = 0; i < n; i++) {
      const at = this.#free.pop();
      if (at === undefined) {
        this.lost += n - i;
        break;
      }
      this.data.set(blocks.data.subarray(i * BLOCK * 4, (i + 1) * BLOCK * 4), at * BLOCK * 4);
      this.bounds.set(blocks.bounds.subarray(i * 5, i * 5 + 5), at * 5);
      this.bounds[at * 5 + 4] = reach(blocks.bounds[i * 5 + 4]!, 1);
      this.texture.addLayerUpdate(Math.floor(at / BLOCK));
      this.end = Math.max(this.end, at + 1);
      out.push(at);
    }
    if (out.length) this.texture.needsUpdate = true;
    this.#used += out.length;
    this.plants += blocks.count;
    return out;
  }

  show(list: readonly number[], on: boolean): void {
    for (const b of list) {
      if (!on) this.shown[b] = 0;
      else if (this.shown[b] === 0) {
        this.shown[b] = WAITS;
        this.#waits = true;
      }
    }
    this.version++;
  }

  /** Every frame: new blocks fade in together, those that come meanwhile are the next wave. Returns how far the wave is, 0..1. */
  arrive(now: number, ms: number): number {
    const watched = now - this.#seen < 300;
    this.#seen = now;
    if (this.#wave && watched && now - this.#wave < ms) return (now - this.#wave) / ms;
    if (!this.#wave && !this.#waits) return 1;
    // Behind a cover or at the start nobody watches: everything stands at once.
    const { shown } = this;
    for (let b = 0; b < this.end; b++) {
      if (shown[b] === COMES) shown[b] = 1;
      else if (shown[b] === WAITS) shown[b] = watched ? COMES : 1;
    }
    this.#wave = watched && this.#waits ? now : 0;
    this.#waits = false;
    this.version++;
    return this.#wave ? 0 : 1;
  }

  /** The numbers stay in memory until the place is used again; nobody draws them. */
  remove(list: readonly number[], count: number): void {
    this.show(list, false);
    // Low numbers are handed out first, so `end` stays small.
    this.#free.push(...list);
    this.#free.sort((a, b) => b - a);
    this.#used -= list.length;
    this.plants -= count;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
