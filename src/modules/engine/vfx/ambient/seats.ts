import type { Point3, VfxHandle } from '@contracts';

interface Seat {
  handle: VfxHandle | undefined;
  x: number;
  z: number;
  wanted: boolean;
}

/** A fixed number of emitters that sit on whichever places are the nearest. Places that stay near keep theirs. */
export class Seats {
  readonly #seats: Seat[];
  readonly #open: (at: Point3) => VfxHandle;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };

  constructor(count: number, open: (at: Point3) => VfxHandle) {
    this.#seats = Array.from({ length: count }, () => ({ handle: undefined, x: 0, z: 0, wanted: false }));
    this.#open = open;
  }

  get used(): number {
    return this.#seats.reduce((n, s) => n + (s.handle ? 1 : 0), 0);
  }

  /** `places` = x y z of the wanted places, nearest first. */
  assign(places: Float32Array, count: number, rate: number): void {
    for (const s of this.#seats) s.wanted = false;
    for (let i = 0; i < count; i++) {
      const s = this.#find(places[i * 3]!, places[i * 3 + 2]!);
      if (s) s.wanted = true;
    }
    for (const s of this.#seats) {
      if (s.wanted || !s.handle) continue;
      s.handle.stop();
      s.handle = undefined;
    }
    for (let i = 0; i < count; i++) {
      const x = places[i * 3]!, z = places[i * 3 + 2]!;
      let s = this.#find(x, z);
      if (!s) {
        s = this.#seats.find((q) => !q.handle);
        if (!s) return;
        s.x = x;
        s.z = z;
        this.#at.x = x;
        this.#at.y = places[i * 3 + 1]!;
        this.#at.z = z;
        s.handle = this.#open(this.#at);
      }
      s.handle!.setRate(rate);
    }
  }

  clear(): void {
    for (const s of this.#seats) {
      s.handle?.stop();
      s.handle = undefined;
    }
  }

  #find(x: number, z: number): Seat | undefined {
    for (const s of this.#seats) if (s.handle && s.x === x && s.z === z) return s;
    return undefined;
  }
}
