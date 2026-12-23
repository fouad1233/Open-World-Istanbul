import type { MeshData } from '@contracts';
import type { SolidArrays } from '@contracts/ext/buildings.ts';
import { MATERIALS } from '@kit/materials/table.ts';

const INDEX = new Map(MATERIALS.map((m) => [m.id, m]));

/** Growing list of numbers in a typed array. */
export class Numbers<T extends Float32Array | Uint8Array | Uint32Array> {
  data: T;
  size = 0;

  constructor(data: T) {
    this.data = data;
  }

  room(n: number): number {
    const at = this.size;
    this.size += n;
    if (this.size > this.data.length) {
      const next = new (this.data.constructor as new (n: number) => T)(Math.max(this.size, this.data.length * 2));
      next.set(this.data);
      this.data = next;
    }
    return at;
  }

  take(): T {
    return this.data.slice(0, this.size) as T;
  }
}

/** Sides of a box in `Soup.box`. */
export const SIDE = { front: 1, back: 2, left: 4, right: 8, top: 16, bottom: 32 } as const;
const OPEN_BACK = 63 - SIDE.back;

/** Position and directions of a wall: u along it, v up, d outwards. */
export interface Frame { x: number; y: number; z: number; tx: number; tz: number; nx: number; nz: number }

/** Triangles for the shared `solid` material, written straight into flat arrays. */
export class Soup {
  readonly #pos = new Numbers(new Float32Array(9000));
  readonly #nor = new Numbers(new Float32Array(9000));
  readonly #uv = new Numbers(new Float32Array(6000));
  readonly #col = new Numbers(new Uint8Array(12000));
  readonly #mat = new Numbers(new Float32Array(3000));
  readonly #idx = new Numbers(new Uint32Array(6000));
  #r = 255; #g = 255; #b = 255; #a = 255; #m = 0;
  #f: Frame = { x: 0, y: 0, z: 0, tx: 1, tz: 0, nx: 0, nz: 1 };

  get vertices(): number {
    return this.#mat.size;
  }

  get triangles(): number {
    return this.#idx.size / 3;
  }

  get indexCount(): number {
    return this.#idx.size;
  }

  /** Material of `@kit/materials`, colour 0xRRGGBB, occlusion 0..1. */
  paint(id: string, color?: number, ao = 1): this {
    const m = INDEX.get(id);
    if (!m) throw new Error(`Unknown material "${id}"`);
    this.#m = m.index;
    const c = color ?? parseInt(m.tint.slice(1), 16);
    this.#r = c >> 16;
    this.#g = (c >> 8) & 255;
    this.#b = c & 255;
    this.#a = Math.round(ao * 255);
    return this;
  }

  frame(f: Frame): this {
    this.#f = f;
    return this;
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const i = this.#mat.size;
    let p = this.#pos.room(3);
    this.#pos.data[p] = x; this.#pos.data[p + 1] = y; this.#pos.data[p + 2] = z;
    p = this.#nor.room(3);
    this.#nor.data[p] = nx; this.#nor.data[p + 1] = ny; this.#nor.data[p + 2] = nz;
    p = this.#uv.room(2);
    this.#uv.data[p] = u; this.#uv.data[p + 1] = v;
    p = this.#col.room(4);
    this.#col.data[p] = this.#r; this.#col.data[p + 1] = this.#g; this.#col.data[p + 2] = this.#b; this.#col.data[p + 3] = this.#a;
    p = this.#mat.room(1);
    this.#mat.data[p] = this.#m;
    return i;
  }

  tri(a: number, b: number, c: number): void {
    const p = this.#idx.room(3);
    this.#idx.data[p] = a; this.#idx.data[p + 1] = b; this.#idx.data[p + 2] = c;
  }

  /** Flat quad, corners counter-clockwise seen from the side of the normal; `uv` in metres from the first corner. */
  quad(p: readonly number[], nx: number, ny: number, nz: number, u0 = 0, v0 = 0): void {
    const wx = p[3] - p[0], wy = p[4] - p[1], wz = p[5] - p[2], w = Math.hypot(wx, wy, wz) || 1, hx = p[9] - p[0], hy = p[10] - p[1], hz = p[11] - p[2], h = Math.hypot(hx, hy, hz) || 1;
    const a = this.vertex(p[0], p[1], p[2], nx, ny, nz, u0, v0), b = this.vertex(p[3], p[4], p[5], nx, ny, nz, u0 + w, v0), c = this.vertex(p[6], p[7], p[8], nx, ny, nz, u0 + w, v0 + h), d = this.vertex(p[9], p[10], p[11], nx, ny, nz, u0, v0 + h);
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** Box in the current frame: u along the wall, v up, d outwards. `sides` = sum of `SIDE`; the back is left out. */
  box(u0: number, u1: number, v0: number, v1: number, d0: number, d1: number, sides: number = OPEN_BACK): this {
    const f = this.#f, X = (u: number, d: number): number => f.x + f.tx * u + f.nx * d, Z = (u: number, d: number): number => f.z + f.tz * u + f.nz * d, y0 = f.y + v0, y1 = f.y + v1;
    const face = (ua: number, da: number, ub: number, db: number, nx: number, nz: number): void => this.quad([X(ua, da), y0, Z(ua, da), X(ub, db), y0, Z(ub, db), X(ub, db), y1, Z(ub, db), X(ua, da), y1, Z(ua, da)], nx, 0, nz, ua, v0);
    if (sides & SIDE.front) face(u0, d1, u1, d1, f.nx, f.nz);
    if (sides & SIDE.back) face(u1, d0, u0, d0, -f.nx, -f.nz);
    if (sides & SIDE.left) face(u0, d0, u0, d1, -f.tx, -f.tz);
    if (sides & SIDE.right) face(u1, d1, u1, d0, f.tx, f.tz);
    if (sides & SIDE.top) this.quad([X(u0, d1), y1, Z(u0, d1), X(u1, d1), y1, Z(u1, d1), X(u1, d0), y1, Z(u1, d0), X(u0, d0), y1, Z(u0, d0)], 0, 1, 0);
    if (sides & SIDE.bottom) this.quad([X(u0, d0), y0, Z(u0, d0), X(u1, d0), y0, Z(u1, d0), X(u1, d1), y0, Z(u1, d1), X(u0, d1), y0, Z(u0, d1)], 0, -1, 0);
    return this;
  }

  /** Copies ready geometry: turned by `yaw`, scaled, moved. `tint` replaces its colour where it had none of its own. */
  stamp(m: MeshData, x: number, y: number, z: number, yaw: number, scale = 1, remap?: (material: number) => number): void {
    const c = Math.cos(yaw), s = Math.sin(yaw), n = m.materials.length, base = this.#mat.size;
    const pos = this.#pos.room(n * 3), nor = this.#nor.room(n * 3), uv = this.#uv.room(n * 2), col = this.#col.room(n * 4), mat = this.#mat.room(n), P = this.#pos.data, N = this.#nor.data;
    for (let i = 0; i < n; i++) {
      const px = m.positions[i * 3], pz = m.positions[i * 3 + 2], nx = m.normals[i * 3], nz = m.normals[i * 3 + 2], o = i * 3;
      P[pos + o] = x + (px * c + pz * s) * scale; P[pos + o + 1] = y + m.positions[o + 1] * scale; P[pos + o + 2] = z + (pz * c - px * s) * scale;
      N[nor + o] = nx * c + nz * s; N[nor + o + 1] = m.normals[o + 1]; N[nor + o + 2] = nz * c - nx * s;
      this.#mat.data[mat + i] = remap ? remap(m.materials[i]) : m.materials[i];
    }
    this.#uv.data.set(m.uvs, uv);
    this.#col.data.set(m.colors, col);
    const at = this.#idx.room(m.indices.length), I = this.#idx.data;
    for (let i = 0; i < m.indices.length; i++) I[at + i] = m.indices[i] + base;
  }

  /** Triangles added since `vertex` / `index`, for a collider. */
  copyTo(out: Triangles, vertex: number, index: number): void {
    out.add(this.#pos.data.subarray(vertex * 3, this.#mat.size * 3), this.#idx.data.subarray(index, this.#idx.size), vertex);
  }

  done(): SolidArrays | null {
    if (!this.#idx.size) return null;
    return { positions: this.#pos.take(), normals: this.#nor.take(), uvs: this.#uv.take(), colors: this.#col.take(), materials: this.#mat.take(), indices: this.#idx.take() };
  }
}

export class Triangles {
  readonly #pos = new Numbers(new Float32Array(3000));
  readonly #idx = new Numbers(new Uint32Array(3000));

  add(positions: ArrayLike<number>, indices: ArrayLike<number>, base = 0): void {
    const v = this.#pos.size / 3, p = this.#pos.room(positions.length);
    this.#pos.data.set(positions, p);
    const at = this.#idx.room(indices.length);
    for (let i = 0; i < indices.length; i++) this.#idx.data[at + i] = indices[i] - base + v;
  }

  done(): { positions: Float32Array; indices: Uint32Array } | null {
    return this.#idx.size ? { positions: this.#pos.take(), indices: this.#idx.take() } : null;
  }
}

export const buffersOf = (...parts: Array<object | null | undefined>): ArrayBuffer[] => parts.flatMap((p) => (p ? Object.values(p).filter(ArrayBuffer.isView).map((a) => a.buffer as ArrayBuffer) : []));
