import { InstancedInterleavedBuffer } from 'three/webgpu';
import type { Point3 } from '@contracts';
import { F, positionAt, STRIDE } from './motion.ts';

/** GPU buffer of particles plus the part of it that changed since the last upload. */
class Upload {
  readonly buffer: InstancedInterleavedBuffer;
  readonly array: Float32Array;
  /** Reused every frame; three.js reads it and empties the list. */
  readonly #range = { start: 0, count: 0 };

  constructor(capacity: number) {
    this.array = new Float32Array(capacity * STRIDE);
    this.buffer = new InstancedInterleavedBuffer(this.array, STRIDE, 1);
  }

  /** Marks particles `from` to `to` (exclusive) as changed. */
  touch(from: number, to: number): void {
    const r = this.#range, ranges = this.buffer.updateRanges;
    const start = from * STRIDE, end = to * STRIDE;
    if (ranges.length === 0) {
      r.start = start;
      r.count = end - start;
      ranges.push(r);
    } else {
      const last = Math.max(r.start + r.count, end);
      r.start = Math.min(r.start, start);
      r.count = last - r.start;
    }
    this.buffer.needsUpdate = true;
  }
}

/** What an effect writes into: one particle at a time, `STRIDE` floats at `offset` of `data`. */
export interface ParticlePool {
  readonly buffer: InstancedInterleavedBuffer;
  readonly capacity: number;
  /** Instances to draw. */
  readonly drawn: number;
  /** Alive, or waiting for their delayed birth. */
  readonly live: number;
  readonly data: Float32Array;
  /** Offset of the next free particle in `data`, or -1. Fill all its fields, then call `commit`. */
  claim(): number;
  commit(): void;
  update(now: number, eye: Point3, forward: Point3): void;
  clear(): void;
}

/**
 * For particles whose order does not matter: solid bodies and light. A particle keeps its place for life, so only births
 * cost something. Dead places are filled again from the front; when all are taken the oldest gives way.
 */
export class RingPool implements ParticlePool {
  readonly capacity: number;
  readonly data: Float32Array;
  drawn = 0;
  readonly #upload: Upload;
  #next = 0;
  #now = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.#upload = new Upload(capacity);
    this.data = this.#upload.array;
  }

  get buffer(): InstancedInterleavedBuffer {
    return this.#upload.buffer;
  }

  get live(): number {
    return this.drawn;
  }

  claim(): number {
    if (this.#next < this.drawn && !this.#dead(this.#next) && this.drawn < this.capacity) this.#next = this.drawn;
    return this.#next * STRIDE;
  }

  commit(): void {
    const i = this.#next;
    this.#upload.touch(i, i + 1);
    this.#next = (i + 1) % this.capacity;
    this.drawn = Math.max(this.drawn, i + 1);
  }

  update(now: number): void {
    this.#now = now;
    if (!this.drawn) return;
    for (let i = 0; i < 64 && this.drawn && this.#dead(this.drawn - 1); i++) this.drawn--;
    if (this.#next >= this.drawn) this.#next = this.#dead(0) ? 0 : this.drawn % this.capacity;
  }

  clear(): void {
    this.drawn = this.#next = 0;
  }

  #dead(i: number): boolean {
    return this.#now > this.data[i * STRIDE + F.birth]! + this.data[i * STRIDE + F.life]!;
  }
}

/** Distances measured per frame; more particles spread over several frames. */
const KEYS_PER_FRAME = 1200;
/** Order changes slowly: a pass over all particles is spread over this many frames. */
const PASS_FRAMES = 4;
const BUCKETS = 4096;

/**
 * For smoke and everything see-through: kept in order from far to near. Distances are measured in slices; when all are known
 * a counting sort copies the particles in order into the GPU buffer. New particles wait at the end (in front) until the next pass.
 */
export class SortedPool implements ParticlePool {
  readonly capacity: number;
  readonly data: Float32Array;
  drawn = 0;
  live = 0;
  readonly #table: Float32Array;
  readonly #upload: Upload;
  /** Slots in use, dense; behind them the free ones. */
  readonly #slots: Uint16Array;
  readonly #keys: Uint16Array;
  readonly #starts = new Uint32Array(BUCKETS + 1);
  readonly #float = new Float32Array(1);
  readonly #bits = new Uint32Array(this.#float.buffer);
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #cursor = 0;

  constructor(capacity: number, table: Float32Array) {
    this.capacity = capacity;
    this.#table = table;
    this.data = new Float32Array(capacity * STRIDE);
    this.#upload = new Upload(capacity);
    this.#slots = Uint16Array.from({ length: capacity }, (_, i) => i);
    this.#keys = new Uint16Array(capacity);
  }

  get buffer(): InstancedInterleavedBuffer {
    return this.#upload.buffer;
  }

  claim(): number {
    return this.live < this.capacity ? this.#slots[this.live]! * STRIDE : -1;
  }

  commit(): void {
    const o = this.#slots[this.live++]! * STRIDE;
    if (this.drawn >= this.capacity) return;
    copy(this.data, o, this.#upload.array, this.drawn * STRIDE);
    this.#upload.touch(this.drawn, ++this.drawn);
  }

  update(now: number, eye: Point3, forward: Point3): void {
    if (!this.live) {
      this.drawn = this.#cursor = 0;
      return;
    }
    const { data } = this, slots = this.#slots, keys = this.#keys, table = this.#table, at = this.#at, float = this.#float, bits = this.#bits;
    const slice = Math.min(Math.max(Math.ceil(this.live / PASS_FRAMES), 60), KEYS_PER_FRAME), end = Math.min(this.#cursor + slice, this.live);
    let i = this.#cursor, last = end;
    while (i < last) {
      const slot = slots[i]!, o = slot * STRIDE, age = now - data[o + F.birth]!;
      if (age > data[o + F.life]!) {
        // The last one takes its place and is looked at next.
        const tail = --this.live;
        slots[i] = slots[tail]!;
        slots[tail] = slot;
        last = Math.min(last, this.live);
        continue;
      }
      positionAt(table, data, o, Math.max(age, 0), at);
      float[0] = Math.max((at.x - eye.x) * forward.x + (at.y - eye.y) * forward.y + (at.z - eye.z) * forward.z, 0.125);
      // The upper bits of a float rise with its logarithm: 256 steps per doubling, from 1/8 m to 8 km.
      keys[i] = Math.max(BUCKETS - 1 - ((bits[0]! >>> 15) - 31744), 0);
      i++;
    }
    this.#cursor = i;
    if (i >= this.live) this.#rebuild();
  }

  clear(): void {
    this.live = this.drawn = this.#cursor = 0;
  }

  #rebuild(): void {
    this.#cursor = 0;
    const { data, live } = this, slots = this.#slots, keys = this.#keys, starts = this.#starts, target = this.#upload.array;
    this.drawn = live;
    if (!live) return;
    starts.fill(0);
    for (let i = 0; i < live; i++) starts[keys[i]! + 1]!++;
    for (let b = 0; b < BUCKETS; b++) starts[b + 1]! += starts[b]!;
    for (let i = 0; i < live; i++) copy(data, slots[i]! * STRIDE, target, starts[keys[i]!]!++ * STRIDE);
    this.#upload.touch(0, live);
  }
}

function copy(from: Float32Array, a: number, to: Float32Array, b: number): void {
  for (let i = 0; i < STRIDE; i++) to[b + i] = from[a + i]!;
}
