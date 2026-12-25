import type { MeshData, Vec3 } from '@contracts';
import type { SolidArrays } from '@contracts/ext/buildings.ts';
import { MATERIALS } from '@kit/materials/table.ts';
import { rightOf } from '../street/assign.ts';

const INDEX = new Map(MATERIALS.map((m) => [m.id, m.index]));

/** Triangles for `classMaterial('solid')`, drawn in the frame of a shop front: u to the right, v up from the floor, d out of the wall. */
export class FrontMesh {
  readonly #pos: number[] = [];
  readonly #nor: number[] = [];
  readonly #uv: number[] = [];
  readonly #col: number[] = [];
  readonly #mat: number[] = [];
  readonly #idx: number[] = [];
  #x = 0; #y = 0; #z = 0; #tx = 1; #tz = 0; #nx = 0; #nz = 1;
  #m = 0; #r = 255; #g = 255; #b = 255;

  get triangles(): number {
    return this.#idx.length / 3;
  }

  at(slot: { x: number; y: number; z: number; yaw: number }): this {
    [this.#x, this.#y, this.#z] = [slot.x, slot.y, slot.z];
    [this.#tx, this.#tz] = rightOf(slot.yaw);
    [this.#nx, this.#nz] = [-Math.sin(slot.yaw), -Math.cos(slot.yaw)];
    return this;
  }

  /** Tile-local position of a point of the front. */
  point(u: number, v: number, d: number): [number, number, number] {
    return [this.#x + this.#tx * u + this.#nx * d, this.#y + v, this.#z + this.#tz * u + this.#nz * d];
  }

  paint(material: string, color: string): this {
    const m = INDEX.get(material), c = parseInt(color.slice(1), 16);
    if (m === undefined) throw new Error(`Unknown material "${material}"`);
    this.#m = m;
    [this.#r, this.#g, this.#b] = [c >> 16, (c >> 8) & 255, c & 255];
    return this;
  }

  /** Four corners [u, v, d], counter-clockwise seen from the lit side. */
  quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): this {
    const p = [a, b, c, d].map(([u, v, w]) => this.point(u!, v!, w!)), e = [0, 1, 2].map((k) => p[1]![k]! - p[0]![k]!), f = [0, 1, 2].map((k) => p[3]![k]! - p[0]![k]!);
    const n = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!], l = Math.hypot(...n) || 1, w = Math.hypot(...e), h = Math.hypot(...f), at = this.#mat.length;
    for (const [i, q] of p.entries()) {
      this.#pos.push(...q);
      this.#nor.push(n[0]! / l, n[1]! / l, n[2]! / l);
      this.#uv.push(i === 1 || i === 2 ? w : 0, i > 1 ? h : 0);
      this.#col.push(this.#r, this.#g, this.#b, 255);
      this.#mat.push(this.#m);
    }
    this.#idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
    return this;
  }

  /** Box without its back, which touches the wall. */
  box(u0: number, u1: number, v0: number, v1: number, d0: number, d1: number): this {
    return this.quad([u0, v0, d1], [u1, v0, d1], [u1, v1, d1], [u0, v1, d1]).quad([u0, v0, d0], [u0, v0, d1], [u0, v1, d1], [u0, v1, d0]).quad([u1, v0, d1], [u1, v0, d0], [u1, v1, d0], [u1, v1, d1])
      .quad([u0, v1, d1], [u1, v1, d1], [u1, v1, d0], [u0, v1, d0]).quad([u0, v0, d0], [u1, v0, d0], [u1, v0, d1], [u0, v0, d1]);
  }

  /** Copies a finished model; its front looks out of the wall, `turn` turns it to the left, `y` is the ground in tile heights. */
  stamp(m: MeshData, u: number, d: number, y: number, turn = 0, scale = 1): void {
    const [x, , z] = this.point(u, 0, d), yaw = Math.atan2(-this.#nx, -this.#nz) + turn, c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale, base = this.#mat.length;
    for (let i = 0; i < m.materials.length; i++) {
      const o = i * 3, px = m.positions[o]!, pz = m.positions[o + 2]!, nx = m.normals[o]!, nz = m.normals[o + 2]!;
      this.#pos.push(x + px * c + pz * s, y + m.positions[o + 1]! * scale, z + pz * c - px * s);
      this.#nor.push((nx * c + nz * s) / scale, m.normals[o + 1]!, (nz * c - nx * s) / scale);
      this.#uv.push(m.uvs[i * 2]!, m.uvs[i * 2 + 1]!);
      this.#col.push(m.colors[i * 4]!, m.colors[i * 4 + 1]!, m.colors[i * 4 + 2]!, m.colors[i * 4 + 3]!);
      this.#mat.push(m.materials[i]!);
    }
    for (const i of m.indices) this.#idx.push(i + base);
  }

  /** Where `stamp` puts one point of the model. */
  stamped([px, py, pz]: Vec3, u: number, d: number, y: number, turn: number, scale: number): Vec3 {
    const [x, , z] = this.point(u, 0, d), yaw = Math.atan2(-this.#nx, -this.#nz) + turn, c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
    return [x + px * c + pz * s, y + py * scale, z + pz * c - px * s];
  }

  done(): SolidArrays | null {
    if (!this.#idx.length) return null;
    return { positions: Float32Array.from(this.#pos), normals: Float32Array.from(this.#nor), uvs: Float32Array.from(this.#uv), colors: Uint8Array.from(this.#col), materials: Float32Array.from(this.#mat), indices: Uint32Array.from(this.#idx) };
  }
}
