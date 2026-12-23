import type { ColliderShape, Lod, ModelAnchor, ModelLight, ModelSign, PrimitiveOptions, RoundOptions, Vec3 } from '@contracts';
import { SeededRng } from '../../core/math/rng.ts';
import { material, type MaterialDef } from '../materials/table.ts';
import { ModelError } from './errors.ts';
import { parseColor } from './helpers.ts';
import { compose, determinant, identity, multiply, normalMatrix, type Mat } from './matrix.ts';
import { Creaser, MeshBuffer, type NodeDraft } from './buffers.ts';
import { Soup } from './soup.ts';

/** Faces that meet below 40 degrees look like one smooth surface. */
export const CREASE_COS = Math.cos((40 * Math.PI) / 180);
/** Keeps every edge. */
export const FLAT = 0.9999;
export const HALF_PI = Math.PI / 2;
export const TAU = Math.PI * 2;

/** Beyond this a loop has run away; stop before the memory is gone. */
const RUNAWAY = 3_000_000;

/** A part drawn many times: four columns of a 4x4 matrix per copy. */
export interface InstanceGroup {
  node: NodeDraft;
  matrices: number[];
}

/**
 * State and output of a model in progress: frame, material, tint, and the one place where vertices and
 * triangles are written. Shapes are plain functions over a pen; `ModelBuilder` is the public face.
 */
export class Pen {
  readonly lod: Lod;
  readonly detail: boolean;
  readonly rng: SeededRng;
  readonly soup = new Soup();

  readonly nodes: NodeDraft[] = [];
  readonly groups: InstanceGroup[] = [];
  readonly colliders: ColliderShape[] = [];
  readonly lights: ModelLight[] = [];
  readonly anchors: ModelAnchor[] = [];
  readonly signs: ModelSign[] = [];
  /** Doubts of the running call; the builder adds the name of the call. */
  readonly doubts: string[] = [];
  triangles = 0;

  /** Current frame -> current node. */
  m: Mat = identity();
  /** Current node -> model root, for colliders, lights and anchors. */
  toRoot: Mat = identity();
  /** Triangles drawn inside `solid`, as corners in model space. */
  capture: Soup | null = null;
  node: NodeDraft;

  readonly #creaser = new Creaser();
  #first = new Int32Array(256);
  #chain = new Int32Array(256);
  #vertices = new Int32Array(256);
  #keys = new Int32Array(3 * 256);
  #n: Float64Array = normalMatrix(this.m);
  #flip = false;
  #mat: MaterialDef = material('plaster');
  #rgb: readonly [number, number, number] = parseColor(this.#mat.tint);
  #uv = 1;
  #ao = 255;
  #rgba = 0;
  /** Where the current material goes in the current node; found again after either changes. */
  #buffer: MeshBuffer | null = null;

  constructor(lod: Lod, seed: string | number) {
    this.lod = lod;
    this.detail = lod === 0;
    this.rng = new SeededRng(seed);
    this.node = this.createNode('root', null, [0, 0, 0], [0, 0, 0]);
    this.#mix();
  }

  /* ------------------------------------------------------------ state */

  setMaterial(id: string, tint?: string): void {
    try {
      this.#mat = material(id);
    } catch (e) {
      throw new ModelError((e as Error).message);
    }
    this.#buffer = null;
    this.setTint(tint ?? this.#mat.tint);
  }

  setTint(color: string): void {
    this.#rgb = parseColor(color);
    this.#mix();
  }

  setUvScale(k: number): void {
    this.#uv = k;
  }

  setAo(k: number): void {
    this.#ao = Math.round(Math.min(1, Math.max(0, k)) * 255);
    this.#mix();
  }

  /** Render class of the current material. */
  get renderClass(): MaterialDef['renderClass'] {
    return this.#mat.renderClass;
  }

  #mix(): void {
    this.#rgba = (this.#rgb[0] | (this.#rgb[1] << 8) | (this.#rgb[2] << 16) | (this.#ao << 24)) >>> 0;
  }

  /* ------------------------------------------------------------ frames */

  setMatrix(m: Mat): void {
    this.m = m;
    this.#n = normalMatrix(m);
    this.#flip = determinant(m) < 0;
  }

  setNode(node: NodeDraft): void {
    this.node = node;
    this.#buffer = null;
  }

  createNode(name: string, parent: string | null, position: Vec3, rotation: Vec3): NodeDraft {
    const node: NodeDraft = { name, parent, position, rotation, meshes: new Map() };
    this.nodes.push(node);
    return node;
  }

  /** Material, tint, uv scale and shade changed inside `fn` do not leak out. */
  withState(fn: () => void): void {
    const mat = this.#mat, rgb = this.#rgb, uv = this.#uv, ao = this.#ao;
    fn();
    if (mat !== this.#mat) this.#buffer = null;
    this.#mat = mat;
    this.#rgb = rgb;
    this.#uv = uv;
    this.#ao = ao;
    this.#mix();
  }

  /** Runs `fn` in a child frame. */
  inside(local: Mat, fn: () => void): void {
    const saved = this.m;
    this.setMatrix(multiply(saved, local));
    this.withState(fn);
    this.setMatrix(saved);
  }

  placed(o: PrimitiveOptions, fn: () => void): void {
    if (!o.x && !o.y && !o.z && !o.ry) fn();
    else this.inside(compose([o.x ?? 0, o.y ?? 0, o.z ?? 0], [0, o.ry ?? 0, 0], [1, 1, 1]), fn);
  }

  /** Sides of a round shape at the current level of detail. */
  segments(opts: RoundOptions): number {
    const n = opts.segments ?? 24;
    if (opts.flat || n <= 8) return Math.max(3, n);
    return this.lod === 0 ? n : this.lod === 1 ? Math.max(8, Math.round(n / 2)) : Math.max(6, Math.round(n / 4));
  }

  /* ------------------------------------------------------------ output */

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const m = this.m, k = this.#n;
    const px = m[0]! * x + m[3]! * y + m[6]! * z + m[9]!, py = m[1]! * x + m[4]! * y + m[7]! * z + m[10]!, pz = m[2]! * x + m[5]! * y + m[8]! * z + m[11]!;
    if (!Number.isFinite(px + py + pz)) throw new ModelError(`vertex (${x}, ${y}, ${z}) is not a finite number (node "${this.node.name}", material "${this.#mat.id}")`);
    const ax = k[0]! * nx + k[3]! * ny + k[6]! * nz, ay = k[1]! * nx + k[4]! * ny + k[7]! * nz, az = k[2]! * nx + k[5]! * ny + k[8]! * nz;
    const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
    return (this.#buffer ?? this.#open()).vertex(px, py, pz, ax / l, ay / l, az / l, u * this.#uv, v * this.#uv, this.#rgba, this.#mat.index);
  }

  triangle(a: number, b: number, c: number): void {
    const buf = this.#buffer!;
    if (this.#flip) buf.triangle(a, c, b);
    else buf.triangle(a, b, c);
    if (this.capture) this.#record(this.capture, buf.positions, a, this.#flip ? c : b, this.#flip ? b : c);
    if (++this.triangles > RUNAWAY) throw new ModelError(`more than ${RUNAWAY / 1e6} million triangles: a loop has run away`);
  }

  /** Shades and writes the soup: faces that meet at less than the crease angle share a normal. */
  facets(creaseCos: number): void {
    const { positions: p, uvs, indices, indexCount, vertexCount, hasUvs } = this.soup;
    this.#creaser.run(this.soup, creaseCos);
    const N = this.#creaser.normals;
    if (vertexCount > this.#first.length) this.#first = new Int32Array(vertexCount * 2);
    if (indexCount > this.#chain.length) {
      this.#chain = new Int32Array(indexCount * 2);
      this.#vertices = new Int32Array(indexCount * 2);
      this.#keys = new Int32Array(indexCount * 6);
    }
    // Corners of one soup vertex with the same normal become one vertex.
    const first = this.#first.fill(-1, 0, vertexCount), chain = this.#chain, vertices = this.#vertices, keys = this.#keys;
    let used = 0;
    const corner = (i: number): number => {
      const v = indices[i]!, nx = N[i * 3]!, ny = N[i * 3 + 1]!, nz = N[i * 3 + 2]!;
      const kx = Math.round(nx * 500), ky = Math.round(ny * 500), kz = Math.round(nz * 500);
      for (let e = first[v]!; e >= 0; e = chain[e]!) if (keys[e * 3] === kx && keys[e * 3 + 1] === ky && keys[e * 3 + 2] === kz) return vertices[e]!;
      const x = p[v * 3]!, y = p[v * 3 + 1]!, z = p[v * 3 + 2]!;
      let u = x, w = y;
      if (hasUvs) {
        u = uvs[v * 2]!;
        w = uvs[v * 2 + 1]!;
      } else if (Math.abs(ny) > 0.7) w = z;
      else if (Math.abs(nx) > Math.abs(nz)) u = z;
      const e = used++;
      keys[e * 3] = kx;
      keys[e * 3 + 1] = ky;
      keys[e * 3 + 2] = kz;
      chain[e] = first[v]!;
      first[v] = e;
      return (vertices[e] = this.vertex(x, y, z, nx, ny, nz, u, w));
    };
    for (let i = 0; i < indexCount; i += 3) {
      if (N[i * 3] === 0 && N[i * 3 + 1] === 0 && N[i * 3 + 2] === 0) continue;
      this.triangle(corner(i), corner(i + 1), corner(i + 2));
    }
  }

  #open(): MeshBuffer {
    const { meshes } = this.node, cls = this.#mat.renderClass;
    let buf = meshes.get(cls);
    if (!buf) meshes.set(cls, (buf = new MeshBuffer()));
    return (this.#buffer = buf);
  }

  #record(out: Soup, p: Float32Array, a: number, b: number, c: number): void {
    const m = this.toRoot;
    for (let k = 0; k < 3; k++) {
      const o = (k === 0 ? a : k === 1 ? b : c) * 3, x = p[o]!, y = p[o + 1]!, z = p[o + 2]!;
      out.point(m[0]! * x + m[3]! * y + m[6]! * z + m[9]!, m[1]! * x + m[4]! * y + m[7]! * z + m[10]!, m[2]! * x + m[5]! * y + m[8]! * z + m[11]!);
    }
    out.tri(out.vertexCount - 3, out.vertexCount - 2, out.vertexCount - 1);
  }

  /* ------------------------------------------------------------ doubts */

  /** Something that can be drawn but is most likely a mistake. */
  doubt(text: string): void {
    this.doubts.push(text);
  }

  /** `need('w', w, 'h', h)`: numbers that must be finite and larger than zero. */
  need(...pairs: Array<string | number>): void {
    for (let i = 0; i < pairs.length; i += 2) {
      const name = pairs[i] as string, v = pairs[i + 1] as number;
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new ModelError(`${name} is ${String(v)}`);
      if (v === 0) this.doubt(`${name} is 0, so there is nothing to see`);
      else if (v < 0) this.doubt(`${name} is ${v}: a negative size turns the faces inside out`);
    }
  }
}
