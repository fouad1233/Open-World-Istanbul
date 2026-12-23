/** Growing vertex and index buffers. Every mesh of a tile is written into one of these and sent to the main thread. */
import type { StreetMesh } from '@contracts/ext/streets.ts';
import { material } from '@kit/index.ts';

class Grow<T extends Float32Array | Uint32Array | Int8Array | Uint8Array> {
  data: T;
  length = 0;
  constructor(data: T) {
    this.data = data;
  }
  /** Makes room for `n` more values and returns where they go. */
  take(n: number): number {
    const at = this.length;
    this.length += n;
    if (this.length > this.data.length) {
      const next = new (this.data.constructor as new (n: number) => T)(Math.max(this.length, this.data.length * 2));
      next.set(this.data as never);
      this.data = next;
    }
    return at;
  }
  done(): T {
    return this.data.slice(0, this.length) as T;
  }
}

/** Vertices with position, normal, texture coordinates in metres and four bytes that a material understands. */
export class MeshWriter {
  readonly #position = new Grow(new Float32Array(3 * 4096));
  readonly #normal = new Grow(new Int8Array(4 * 4096));
  readonly #uv = new Grow(new Float32Array(2 * 4096));
  readonly #data = new Grow(new Uint8Array(4 * 4096));
  readonly #index = new Grow(new Uint32Array(3 * 8192));

  get vertices(): number {
    return this.#position.length / 3;
  }
  get triangles(): number {
    return this.#index.length / 3;
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, a: number, b: number, c: number, d: number): number {
    const p = this.#position.take(3), P = this.#position.data, n = this.#normal.take(4), N = this.#normal.data, t = this.#uv.take(2), T = this.#uv.data, k = this.#data.take(4), K = this.#data.data;
    P[p] = x, P[p + 1] = y, P[p + 2] = z;
    N[n] = nx * 127, N[n + 1] = ny * 127, N[n + 2] = nz * 127;
    T[t] = u, T[t + 1] = v;
    K[k] = a, K[k + 1] = b, K[k + 2] = c, K[k + 3] = d;
    return p / 3;
  }

  triangle(a: number, b: number, c: number): void {
    const k = this.#index.take(3), I = this.#index.data;
    I[k] = a, I[k + 1] = b, I[k + 2] = c;
  }

  /** x, y, z of all vertices so far; may be longer than they are, and moves when the mesh grows. */
  get positions(): Float32Array {
    return this.#position.data;
  }

  /** Corners of the triangles `from` to `to`. */
  indices(from: number, to: number): Uint32Array {
    return this.#index.data.subarray(from * 3, to * 3);
  }

  /** `base` = triangles that are not only detail. */
  done(base = this.triangles): StreetMesh | null {
    if (!this.triangles) return null;
    return { positions: this.#position.done(), normals: this.#normal.done(), uvs: this.#uv.done(), data: this.#data.done(), indices: this.#index.done(), base: base * 3 };
  }
}

export type V3 = readonly [number, number, number];
export type Rgb = readonly [number, number, number];

export const hexRgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** Material of the shared `solid` class with a colour. */
export interface Skin { index: number; rgb: Rgb }

export function skin(name: string, tint?: string): Skin {
  const m = material(name);
  return { index: m.index, rgb: hexRgb(tint ?? m.tint) };
}

/** Flat-shaded solids: the material number is stored where the paint mesh keeps its kind, see `solidGeometry`. */
export class SolidWriter {
  readonly mesh = new MeshWriter();
  readonly #material: number[] = [];

  /** Corners counter-clockwise seen from outside; texture runs along a-b (u) and up a-d (v), in metres from `u`, `v`. */
  quad(a: V3, b: V3, c: V3, d: V3, s: Skin, u = 0, v = 0, ao = 255): void {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2], gx = d[0] - b[0], gy = d[1] - b[1], gz = d[2] - b[2];
    let nx = fy * gz - fz * gy, ny = fz * gx - fx * gz, nz = fx * gy - fy * gx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-8) return;
    nx /= l, ny /= l, nz /= l;
    const w = Math.hypot(ex, ey, ez) || 1, tx = ex / w, ty = ey / w, tz = ez / w;
    // Second texture axis: across the first one in the plane of the quad.
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    const put = (p: V3): number => {
      const dx = p[0] - a[0], dy = p[1] - a[1], dz = p[2] - a[2];
      this.#material.push(s.index);
      return this.mesh.vertex(p[0], p[1], p[2], nx, ny, nz, u + dx * tx + dy * ty + dz * tz, v + dx * bx + dy * by + dz * bz, s.rgb[0], s.rgb[1], s.rgb[2], ao);
    };
    const [i, j, k, m] = [put(a), put(b), put(c), put(d)];
    this.mesh.triangle(i, j, k);
    this.mesh.triangle(i, k, m);
  }

  /** Any triangle, for deck undersides. */
  triangle(a: V3, b: V3, c: V3, s: Skin, ao = 255): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l, ny /= l, nz /= l;
    const put = (p: V3): number => {
      this.#material.push(s.index);
      return this.mesh.vertex(p[0], p[1], p[2], nx, ny, nz, p[0], p[2], s.rgb[0], s.rgb[1], s.rgb[2], ao);
    };
    this.mesh.triangle(put(a), put(b), put(c));
  }

  /** Upright box around (x, z), turned by `yaw`; `faces` leaves out the bottom, and the top when it is hidden. */
  box(x: number, y0: number, z: number, w: number, h: number, d: number, yaw: number, s: Skin, bottom = false): void {
    const c = Math.cos(yaw), k = Math.sin(yaw), at = (a: number, b: number, y: number): V3 => [x + a * c + b * k, y, z - a * k + b * c];
    const y1 = y0 + h, a = w / 2, b = d / 2;
    const p = [at(-a, b, y0), at(a, b, y0), at(a, -b, y0), at(-a, -b, y0)], q = [at(-a, b, y1), at(a, b, y1), at(a, -b, y1), at(-a, -b, y1)];
    for (let i = 0; i < 4; i++) this.quad(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i], s, 0, y0);
    this.quad(q[0], q[1], q[2], q[3], s);
    if (bottom) this.quad(p[3], p[2], p[1], p[0], s, 0, 0, 150);
  }

  done(): StreetMesh | null {
    const mesh = this.mesh.done();
    return mesh && { ...mesh, materials: Float32Array.from(this.#material) };
  }
}
