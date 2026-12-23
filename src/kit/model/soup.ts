/** Loose triangles of one primitive before shading: written by a shape, read by `Pen.facets`. Reused, so one shape at a time. */
export class Soup {
  positions = new Float64Array(3 * 256);
  uvs = new Float64Array(2 * 256);
  indices = new Uint32Array(3 * 256);
  /** Per triangle: faces of different groups never share a normal; `looks` is free for the shape, see `Pen.facets`. */
  groups = new Int32Array(256);
  looks = new Int32Array(256);
  /** Written with every triangle. */
  group = 0;
  look = 0;
  vertexCount = 0;
  indexCount = 0;
  /** Without own texture coordinates the writer projects them from the dominant axis. */
  hasUvs = false;

  start(): this {
    this.vertexCount = 0;
    this.indexCount = 0;
    this.hasUvs = false;
    this.group = 0;
    this.look = 0;
    return this;
  }

  point(x: number, y: number, z: number): number {
    const i = this.vertexCount++;
    if (i * 3 + 3 > this.positions.length) {
      this.positions = grown(this.positions, i * 6);
      this.uvs = grown(this.uvs, i * 4);
    }
    const p = this.positions, o = i * 3;
    p[o] = x;
    p[o + 1] = y;
    p[o + 2] = z;
    return i;
  }

  pointUv(x: number, y: number, z: number, u: number, v: number): number {
    const i = this.point(x, y, z);
    this.uvs[i * 2] = u;
    this.uvs[i * 2 + 1] = v;
    this.hasUvs = true;
    return i;
  }

  tri(a: number, b: number, c: number): void {
    const i = this.indexCount;
    if (i + 3 > this.indices.length) {
      this.indices = grown(this.indices, i * 2);
      this.groups = grown(this.groups, this.indices.length / 3);
      this.looks = grown(this.looks, this.indices.length / 3);
    }
    this.groups[i / 3] = this.group;
    this.looks[i / 3] = this.look;
    this.indices[i] = a;
    this.indices[i + 1] = b;
    this.indices[i + 2] = c;
    this.indexCount = i + 3;
  }

  /** Four corners in order, split along a-c. */
  quad(a: number, b: number, c: number, d: number): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** Copy with equal corners joined and collapsed triangles left out. */
  welded(perMetre: number): { positions: Float32Array; indices: Uint32Array } {
    const welder = new Welder();
    const positions = new Float32Array(welder.run(this.positions, this.vertexCount, perMetre) * 3);
    for (let i = this.vertexCount - 1; i >= 0; i--) for (let k = 0; k < 3; k++) positions[welder.ids[i]! * 3 + k] = this.positions[i * 3 + k]!;
    const indices = new Uint32Array(this.indexCount);
    let n = 0;
    for (let i = 0; i < this.indexCount; i += 3) {
      const a = welder.ids[this.indices[i]!]!, b = welder.ids[this.indices[i + 1]!]!, c = welder.ids[this.indices[i + 2]!]!;
      if (a === b || b === c || c === a) continue;
      indices[n++] = a;
      indices[n++] = b;
      indices[n++] = c;
    }
    return { positions, indices: indices.slice(0, n) };
  }
}

export function grown<T extends Float32Array | Float64Array | Uint32Array | Int32Array>(old: T, size: number): T {
  const next = new (old.constructor as new (n: number) => T)(Math.max(size, old.length * 2));
  next.set(old);
  return next;
}

/** Finds equal positions with an integer hash table; the tables are reused between calls. */
export class Welder {
  #table = new Int32Array(1024);
  #x = new Int32Array(512);
  #y = new Int32Array(512);
  #z = new Int32Array(512);
  /** Cluster of every vertex after `run`. */
  ids = new Int32Array(512);

  /** Rounds to 1/`perMetre` and numbers the clusters in order of appearance. Returns how many there are. */
  run(positions: ArrayLike<number>, count: number, perMetre: number): number {
    if (count > this.ids.length) {
      this.ids = new Int32Array(count * 2);
      this.#x = new Int32Array(count * 2);
      this.#y = new Int32Array(count * 2);
      this.#z = new Int32Array(count * 2);
    }
    let size = 64;
    while (size < count * 2) size *= 2;
    if (size > this.#table.length) this.#table = new Int32Array(size);
    const table = this.#table.fill(-1, 0, size), mask = size - 1;
    const { ids } = this;
    const X = this.#x, Y = this.#y, Z = this.#z;
    let clusters = 0;
    for (let i = 0, o = 0; i < count; i++, o += 3) {
      const x = Math.round(positions[o]! * perMetre) | 0, y = Math.round(positions[o + 1]! * perMetre) | 0, z = Math.round(positions[o + 2]! * perMetre) | 0;
      let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35);
      h = (h ^ (h >>> 15)) & mask;
      let c = table[h]!;
      while (c >= 0 && (X[c] !== x || Y[c] !== y || Z[c] !== z)) {
        h = (h + 1) & mask;
        c = table[h]!;
      }
      if (c < 0) {
        c = table[h] = clusters++;
        X[c] = x;
        Y[c] = y;
        Z[c] = z;
      }
      ids[i] = c;
    }
    return clusters;
  }
}
