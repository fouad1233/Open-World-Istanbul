import { DataArrayTexture, FloatType, NearestFilter, RGBAFormat } from 'three/webgpu';
import type { PlantBlocks } from '@contracts/ext/vegetation.ts';
import { BLOCK } from './instance.ts';
import { reach } from './reach.ts';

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
  /** 0 = empty or hidden. */
  readonly shown: Uint8Array;
  /** Every block in use lies below this number. */
  end = 0;
  /** Counts changes, so lists know when they are old. */
  version = 0;
  plants = 0;
  /** Blocks that found no room. */
  lost = 0;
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
    for (const b of list) this.shown[b] = on ? 1 : 0;
    this.version++;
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
