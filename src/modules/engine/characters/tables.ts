/** The textures behind the crowd: bodies, their triangles, movements. Things come and go in ranges; only changed layers are sent. */
import { DataArrayTexture, DataTexture, FloatType, HalfFloatType, NearestFilter, RedIntegerFormat, RGBAFormat, RGBAIntegerFormat, RGIntegerFormat, UnsignedIntType, type PixelFormat, type TextureDataType } from 'three/webgpu';
import type { PackedShape } from '@contracts/ext/characters.ts';
import { layout, PIECE, ROW } from './format.ts';

/** Ranges of units inside layers of equal size. First fit, neighbours grow together again. */
export class Ranges {
  used = 0;
  readonly #size: number;
  /** Per layer: start and length of every hole, in order. */
  readonly #holes: number[][];

  constructor(layers: number, size: number) {
    this.#size = size;
    this.#holes = Array.from({ length: layers }, (_, i) => [i * size, size]);
  }

  /** First unit, or -1 when no layer has room. */
  take(n: number): number {
    if (n > this.#size) return -1;
    for (const holes of this.#holes) {
      for (let i = 0; i < holes.length; i += 2) {
        if (holes[i + 1]! < n) continue;
        const at = holes[i]!;
        if (holes[i + 1] === n) holes.splice(i, 2);
        else {
          holes[i] = at + n;
          holes[i + 1] = holes[i + 1]! - n;
        }
        this.used += n;
        return at;
      }
    }
    return -1;
  }

  give(at: number, n: number): void {
    const holes = this.#holes[Math.floor(at / this.#size)]!;
    let i = 0;
    while (i < holes.length && holes[i]! < at) i += 2;
    holes.splice(i, 0, at, n);
    if (i + 2 < holes.length && at + n === holes[i + 2]) {
      holes[i + 1] = n + holes[i + 3]!;
      holes.splice(i + 2, 2);
    }
    if (i > 0 && holes[i - 2]! + holes[i - 1]! === at) {
      holes[i - 1] = holes[i - 1]! + holes[i + 1]!;
      holes.splice(i, 2);
    }
    this.used -= n;
  }
}

type Numbers = Uint32Array<ArrayBuffer> | Uint16Array<ArrayBuffer>;

/** An array texture that is filled in units of `unit` numbers. */
class Table<T extends Numbers> {
  readonly texture: DataArrayTexture;
  readonly data: T;
  readonly #unit: number;
  readonly #layer: number;

  constructor(name: string, data: T, { width, height }: { width: number; height: number }, layers: number, unit: number, format: PixelFormat, type: TextureDataType) {
    const t = new DataArrayTexture(data, width, height, layers);
    t.name = name;
    t.format = format;
    t.type = type;
    t.magFilter = t.minFilter = NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    this.texture = t;
    this.data = data;
    this.#unit = unit;
    this.#layer = data.length / layers;
  }

  write(at: number, values: ArrayLike<number>): void {
    const start = at * this.#unit;
    this.data.set(values, start);
    this.texture.addLayerUpdate(Math.floor(start / this.#layer));
    this.texture.needsUpdate = true;
  }
}

/** Where a shape lies in the tables. */
export interface Room { piece: number; pieces: number; vertex: number; vertices: number }

export interface Sizes { vertices: number; pieces: number; rows: number }

export class Tables {
  readonly vertices: Table<Uint32Array<ArrayBuffer>>;
  readonly skin: Table<Uint32Array<ArrayBuffer>>;
  readonly corners: Table<Uint32Array<ArrayBuffer>>;
  readonly rows: Table<Uint16Array<ArrayBuffer>>;
  /** One row of matrices per person with a skeleton of its own; sent every frame. */
  readonly live: DataTexture;
  readonly liveData: Float32Array<ArrayBuffer>;
  readonly people: DataTexture;
  readonly peopleData: Float32Array<ArrayBuffer>;
  readonly #vertices: Ranges;
  readonly #pieces: Ranges;
  readonly #rows: Ranges;

  /** Sizes in layers: 8192 vertices, 128 pieces, 128 rows each. */
  constructor(layers: Sizes) {
    const v = layout.vertices, p = layout.pieces, r = layout.rows, count = v.width * v.height;
    this.#vertices = new Ranges(layers.vertices, count);
    this.#pieces = new Ranges(layers.pieces, p.height);
    this.#rows = new Ranges(1, layers.rows * r.height);
    this.vertices = new Table('people-vertices', new Uint32Array(count * 4 * layers.vertices), v, layers.vertices, 4, RGBAIntegerFormat, UnsignedIntType);
    this.skin = new Table('people-skin', new Uint32Array(count * 2 * layers.vertices), v, layers.vertices, 2, RGIntegerFormat, UnsignedIntType);
    this.corners = new Table('people-corners', new Uint32Array(PIECE * p.height * layers.pieces), p, layers.pieces, PIECE, RedIntegerFormat, UnsignedIntType);
    this.rows = new Table('people-rows', new Uint16Array(ROW * r.height * layers.rows), r, layers.rows, ROW, RGBAFormat, HalfFloatType);
    this.liveData = new Float32Array(ROW * layout.live.height);
    this.live = floats('people-live', this.liveData, layout.live);
    this.peopleData = new Float32Array(layout.people.width * layout.people.height * 4);
    this.people = floats('people', this.peopleData, layout.people);
  }

  /** Null when the tables are full. */
  place(shape: PackedShape): Room | null {
    const vertices = shape.vertices.length / 4, pieces = shape.corners.length / PIECE, vertex = this.#vertices.take(vertices), piece = this.#pieces.take(pieces);
    if (vertex < 0 || piece < 0) {
      if (vertex >= 0) this.#vertices.give(vertex, vertices);
      if (piece >= 0) this.#pieces.give(piece, pieces);
      return null;
    }
    this.vertices.write(vertex, shape.vertices);
    this.skin.write(vertex, shape.skin);
    this.corners.write(piece, shape.corners.map((v) => v + vertex));
    return { piece, pieces, vertex, vertices };
  }

  remove(room: Room): void {
    this.#vertices.give(room.vertex, room.vertices);
    this.#pieces.give(room.piece, room.pieces);
  }

  /** First row of a clip; it may run over several layers. -1 = full. */
  placeRows(rows: Uint16Array): number {
    const n = rows.length / ROW, at = this.#rows.take(n), layer = layout.rows.height;
    if (at < 0) return -1;
    for (let done = 0; done < n;) {
      const part = Math.min(n - done, layer - ((at + done) % layer));
      this.rows.write(at + done, rows.subarray(done * ROW, (done + part) * ROW));
      done += part;
    }
    return at;
  }

  removeRows(row: number, n: number): void {
    this.#rows.give(row, n);
  }

  get used(): Sizes {
    return { vertices: this.#vertices.used, pieces: this.#pieces.used, rows: this.#rows.used };
  }

  dispose(): void {
    for (const t of [this.vertices, this.skin, this.corners, this.rows]) t.texture.dispose();
    this.live.dispose();
    this.people.dispose();
  }
}

function floats(name: string, data: Float32Array<ArrayBuffer>, { width, height }: { width: number; height: number }): DataTexture {
  const t = new DataTexture(data, width, height, RGBAFormat, FloatType);
  t.name = name;
  t.magFilter = t.minFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}
