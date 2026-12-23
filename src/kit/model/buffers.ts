import type { MeshData, RenderClass, Vec3 } from '@contracts';
import type { Mat } from './matrix.ts';
import { grown, Welder, type Soup } from './soup.ts';

/** Growing vertex arrays for one render class of one node. */
export class MeshBuffer {
  positions = new Float32Array(3 * 64);
  normals = new Float32Array(3 * 64);
  uvs = new Float32Array(2 * 64);
  /** RGBA bytes packed little-endian. */
  colors = new Uint32Array(64);
  materials = new Float32Array(64);
  indices = new Uint32Array(3 * 64);
  vertexCount = 0;
  indexCount = 0;

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, rgba: number, material: number): number {
    const i = this.vertexCount++;
    if (i === this.materials.length) this.#grow(i * 2);
    const o = i * 3, p = this.positions, n = this.normals;
    p[o] = x;
    p[o + 1] = y;
    p[o + 2] = z;
    n[o] = nx;
    n[o + 1] = ny;
    n[o + 2] = nz;
    this.uvs[i * 2] = u;
    this.uvs[i * 2 + 1] = v;
    this.colors[i] = rgba;
    this.materials[i] = material;
    return i;
  }

  triangle(a: number, b: number, c: number): void {
    const i = this.indexCount;
    if (i + 3 > this.indices.length) this.indices = grown(this.indices, i * 2);
    this.indices[i] = a;
    this.indices[i + 1] = b;
    this.indices[i + 2] = c;
    this.indexCount = i + 3;
  }

  /** New vertex on the edge i-j, `t` of the way from i. */
  between(i: number, j: number, t: number): number {
    const mix = (list: Float32Array, width: number, k: number): number => list[i * width + k]! + (list[j * width + k]! - list[i * width + k]!) * t;
    const { positions: p, normals: q, uvs } = this;
    const nx = mix(q, 3, 0), ny = mix(q, 3, 1), nz = mix(q, 3, 2), l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    return this.vertex(mix(p, 3, 0), mix(p, 3, 1), mix(p, 3, 2), nx / l, ny / l, nz / l, mix(uvs, 2, 0), mix(uvs, 2, 1), this.colors[t < 0.5 ? i : j]!, this.materials[i]!);
  }

  /** Grows `box` (min xyz, max xyz) by the vertices moved with `m`. */
  expand(box: number[], m: Mat): void {
    const p = this.positions;
    const m0 = m[0]!, m1 = m[1]!, m2 = m[2]!, m3 = m[3]!, m4 = m[4]!, m5 = m[5]!, m6 = m[6]!, m7 = m[7]!, m8 = m[8]!, m9 = m[9]!, m10 = m[10]!, m11 = m[11]!;
    let [x0, y0, z0, x1, y1, z1] = box as [number, number, number, number, number, number];
    for (let i = 0, n = this.vertexCount * 3; i < n; i += 3) {
      const a = p[i]!, b = p[i + 1]!, c = p[i + 2]!;
      const x = m0 * a + m3 * b + m6 * c + m9, y = m1 * a + m4 * b + m7 * c + m10, z = m2 * a + m5 * b + m8 * c + m11;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    box.splice(0, 6, x0, y0, z0, x1, y1, z1);
  }

  toData(): MeshData {
    const n = this.vertexCount;
    return {
      positions: this.positions.slice(0, n * 3), normals: this.normals.slice(0, n * 3), uvs: this.uvs.slice(0, n * 2),
      colors: new Uint8Array(this.colors.slice(0, n).buffer), materials: this.materials.slice(0, n), indices: this.indices.slice(0, this.indexCount),
    };
  }

  #grow(vertices: number): void {
    this.positions = grown(this.positions, vertices * 3);
    this.normals = grown(this.normals, vertices * 3);
    this.uvs = grown(this.uvs, vertices * 2);
    this.colors = grown(this.colors, vertices);
    this.materials = grown(this.materials, vertices);
  }
}

/** Mutable node while a model is being built. */
export interface NodeDraft {
  name: string;
  parent: string | null;
  position: Vec3;
  rotation: Vec3;
  meshes: Map<RenderClass, MeshBuffer>;
}

/**
 * Per-corner normals: faces that meet at less than the crease angle share a smooth normal, sharper ones keep an
 * edge. Works on positions, so shapes do not need to weld their vertices first.
 */
export class Creaser {
  readonly #welder = new Welder();
  #faces = new Float64Array(4 * 256);
  #next = new Int32Array(3 * 256);
  #head = new Int32Array(256);
  #tail = new Int32Array(256);
  /** Three numbers per corner after `run`. */
  normals = new Float64Array(9 * 256);

  run(soup: Soup, creaseCos: number): void {
    const { positions: p, indices: idx, groups, indexCount } = soup;
    const faces = indexCount / 3;
    if (indexCount * 3 > this.normals.length) {
      this.normals = new Float64Array(indexCount * 6);
      this.#next = new Int32Array(indexCount * 2);
      this.#faces = new Float64Array(faces * 8);
    }
    const clusters = this.#welder.run(p, soup.vertexCount, 2e3);
    if (clusters > this.#head.length) {
      this.#head = new Int32Array(clusters * 2);
      this.#tail = new Int32Array(clusters * 2);
    }
    const ids = this.#welder.ids, next = this.#next, tail = this.#tail, F = this.#faces, out = this.normals;
    const head = this.#head.fill(-1, 0, clusters);
    // Unit normal and double area per face; corners of one place are chained in the order of their faces.
    for (let i = 0, f = 0; i < indexCount; i += 3, f += 4) {
      const a = idx[i]! * 3, b = idx[i + 1]! * 3, c = idx[i + 2]! * 3;
      const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!;
      const vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz), k = l > 0 ? 1 / l : 0;
      F[f] = nx * k;
      F[f + 1] = ny * k;
      F[f + 2] = nz * k;
      F[f + 3] = l;
      for (let q = i; q < i + 3; q++) {
        const id = ids[idx[q]!]!;
        next[q] = -1;
        if (head[id]! < 0) head[id] = q;
        else next[tail[id]!] = q;
        tail[id] = q;
      }
    }
    for (let i = 0; i < indexCount; i++) {
      const face = (i / 3) | 0, f = face * 4, group = groups[face]!;
      const fx = F[f]!, fy = F[f + 1]!, fz = F[f + 2]!;
      let x = 0, y = 0, z = 0;
      for (let q = head[ids[idx[i]!]!]!; q >= 0; q = next[q]!) {
        const other = (q / 3) | 0, g = other * 4;
        const gx = F[g]!, gy = F[g + 1]!, gz = F[g + 2]!;
        if (fx * gx + fy * gy + fz * gz < creaseCos || groups[other] !== group) continue;
        const w = F[g + 3]!;
        x += gx * w;
        y += gy * w;
        z += gz * w;
      }
      const l = Math.sqrt(x * x + y * y + z * z), k = l > 0 ? 1 / l : 0;
      out[i * 3] = x * k;
      out[i * 3 + 1] = y * k;
      out[i * 3 + 2] = z * k;
    }
  }
}
