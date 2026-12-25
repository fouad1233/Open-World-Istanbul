import type { Person } from './person.ts';

const CELL = 3, WIDTH = 256, MASK = WIDTH - 1;

/** Who stands near whom, rebuilt every few frames from scratch. Cells of 3 m that repeat every 768 m; no garbage. */
export class CrowdHash {
  readonly #head = new Int32Array(WIDTH * WIDTH).fill(-1);
  #next = new Int32Array(1024);
  #people: readonly Person[] = [];
  readonly #used: number[] = [];

  build(people: readonly Person[]): void {
    for (const i of this.#used) this.#head[i] = -1;
    this.#used.length = 0;
    this.#people = people;
    if (this.#next.length < people.length) this.#next = new Int32Array(people.length * 2);
    for (let i = 0; i < people.length; i++) {
      const { x, z } = people[i]!.position, at = (Math.floor(x / CELL) & MASK) * WIDTH + (Math.floor(z / CELL) & MASK);
      if (this.#head[at] === -1) this.#used.push(at);
      this.#next[i] = this.#head[at]!;
      this.#head[at] = i;
    }
  }

  /** Calls `visit` for everybody within about `radius` metres; check the distance yourself. */
  near(x: number, z: number, radius: number, visit: (p: Person) => void): void {
    const x1 = Math.floor((x + radius) / CELL), z1 = Math.floor((z + radius) / CELL);
    for (let i = Math.floor((x - radius) / CELL); i <= x1; i++) for (let j = Math.floor((z - radius) / CELL); j <= z1; j++) {
      for (let k = this.#head[(i & MASK) * WIDTH + (j & MASK)]!; k >= 0; k = this.#next[k]!) {
        const p = this.#people[k];
        if (p) visit(p);
      }
    }
  }
}
