import { clamp } from '@core/math/index.ts';

/** Slower boats leave no white water, metres per second. */
const SLOWEST = 0.9;
/** A boat that was silent for this long starts a new trail. */
const PAUSE = 0.6;
/** A longer step than this between two calls is a teleport. */
const JUMP = 40;
/** The bow is about this many widths ahead of the middle of a boat, the stern as many behind. */
export const BOW = 2;

/** Seconds until the last trace of a wake is gone. Ferries leave a street across the strait, dinghies a scratch. */
export function wakeLife(speed: number, width: number): number {
  return clamp(5 + Math.abs(speed) * 0.9 + width * 1.3, 6, 42);
}

interface Trail {
  slot: number;
  x: number;
  z: number;
  sideX: number;
  sideZ: number;
  time: number;
  speed: number;
  width: number;
  along: number;
  seen: number;
}

/**
 * Wakes of all boats as short pieces of ribbon in one ring buffer. A piece is written once and then only fades in the
 * shader; just the newest piece of every boat changes from frame to frame.
 */
export class WakeTrails {
  readonly capacity: number;
  /** Start x z, end x z in world metres. */
  readonly ends: Float32Array;
  /** Unit vector to the right of the course at start and end. */
  readonly sides: Float32Array;
  /** Time of birth and speed at start, then at end. */
  readonly times: Float32Array;
  /** Boat width at start and end, metres travelled at start and end. */
  readonly shapes: Float32Array;
  /** Changed slots since the last `take`, as a list without gaps in time order. */
  readonly #dirty = new Set<number>();
  /** Time when the slot is empty again. */
  readonly #until: Float64Array;
  readonly #trails = new Map<number, Trail>();
  #next = 0;
  #time = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.ends = new Float32Array(capacity * 4);
    this.sides = new Float32Array(capacity * 4);
    this.times = new Float32Array(capacity * 4).fill(-1e6);
    this.shapes = new Float32Array(capacity * 4);
    this.#until = new Float64Array(capacity).fill(-1);
  }

  get time(): number {
    return this.#time;
  }

  update(dt: number): void {
    this.#time += dt;
    for (const [id, t] of this.#trails) if (this.#time - t.seen > PAUSE) this.#trails.delete(id);
  }

  /** `yaw` 0 looks to -z, positive turns left; `speed` in m/s, negative astern. */
  add(id: number, x: number, z: number, yaw: number, speed: number, width: number): void {
    const v = Math.abs(speed), way = speed < 0 ? -1 : 1;
    const dx = -Math.sin(yaw) * way, dz = -Math.cos(yaw) * way;
    const px = x + dx * width * BOW, pz = z + dz * width * BOW;
    let t = this.#trails.get(id);
    if (v < SLOWEST || (t && Math.hypot(px - t.x, pz - t.z) > JUMP)) {
      this.#trails.delete(id);
      t = undefined;
      if (v < SLOWEST) return;
    }
    const sideX = -dz, sideZ = dx;
    if (!t) {
      this.#trails.set(id, { slot: this.#take(), x: px, z: pz, sideX, sideZ, time: this.#time, speed: v, width, along: 0, seen: this.#time });
      return;
    }
    t.seen = this.#time;
    const step = Math.hypot(px - t.x, pz - t.z), along = t.along + step;
    this.#write(t, px, pz, sideX, sideZ, v, width, along);
    const turned = 1 - (sideX * t.sideX + sideZ * t.sideZ);
    if (step < clamp(v * 0.35, 1.2, 6) && (turned < 0.004 || step < 0.8)) return;
    Object.assign(t, { slot: this.#take(), x: px, z: pz, sideX, sideZ, time: this.#time, speed: v, width, along });
  }

  #take(): number {
    const slot = this.#next;
    this.#next = (slot + 1) % this.capacity;
    // Nothing to see until the boat has moved on.
    this.times.fill(-1e6, slot * 4, slot * 4 + 4);
    this.#dirty.add(slot);
    return slot;
  }

  #write(t: Trail, x: number, z: number, sideX: number, sideZ: number, speed: number, width: number, along: number): void {
    const o = t.slot * 4;
    this.ends[o] = t.x;
    this.ends[o + 1] = t.z;
    this.ends[o + 2] = x;
    this.ends[o + 3] = z;
    this.sides[o] = t.sideX;
    this.sides[o + 1] = t.sideZ;
    this.sides[o + 2] = sideX;
    this.sides[o + 3] = sideZ;
    this.times[o] = t.time;
    this.times[o + 1] = t.speed;
    this.times[o + 2] = this.#time;
    this.times[o + 3] = speed;
    this.shapes[o] = t.width;
    this.shapes[o + 1] = width;
    this.shapes[o + 2] = t.along;
    this.shapes[o + 3] = along;
    this.#until[t.slot] = this.#time + wakeLife(speed, width);
    this.#dirty.add(t.slot);
  }

  /** Slots written since the last call. */
  takeDirty(): readonly number[] {
    const list = [...this.#dirty];
    this.#dirty.clear();
    return list;
  }

  isAlive(slot: number): boolean {
    return this.#until[slot]! > this.#time;
  }

  /** Pieces that still show, and one more than the highest of their slots. */
  get used(): { count: number; end: number } {
    let count = 0, end = 0;
    for (let i = 0; i < this.capacity; i++) if (this.isAlive(i)) {
      count++;
      end = i + 1;
    }
    return { count, end };
  }
}
