import { BufferAttribute, BufferGeometry, Color, Group, Mesh } from 'three/webgpu';
import type { MeshData, RenderClass } from '@contracts';
import type { SilhouetteMeshes } from '@contracts/ext/landmarks.ts';
import { classMaterial } from '@kit/render/index.ts';
import { skylineMaterial } from './floodlight.ts';

/** One silhouette at its place. The object itself is the identity: the same one is written to the graphics card only once. */
export interface SkylineShape {
  meshes: SilhouetteMeshes;
  /** See `Silhouette.thin`; belongs to the walls. */
  thin: Int16Array | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  height: number;
  floodlight: string | null;
}

const LAYOUT = [['position', Float32Array, 3, false], ['normal', Float32Array, 3, false], ['uv', Float32Array, 2, false], ['color', Uint8Array, 4, true], ['material', Float32Array, 1, false], ['flood', Uint8Array, 4, true], ['thin', Int16Array, 4, true]] as const;

/** All silhouettes of the city, one mesh and one draw call per render class. */
export class Skyline {
  readonly root = new Group();
  readonly #pools = new Map<RenderClass, Pool>();

  constructor() {
    this.root.name = 'landmark skyline';
  }

  get triangles(): number {
    return [...this.#pools.values()].reduce((n, p) => n + p.triangles, 0);
  }

  get drawCalls(): number {
    return [...this.#pools.values()].filter((p) => p.triangles).length;
  }

  /** Shows exactly these shapes from the next frame on. */
  show(shapes: readonly SkylineShape[]): void {
    const classes = new Set<RenderClass>(this.#pools.keys());
    for (const s of shapes) for (const cls of Object.keys(s.meshes)) classes.add(cls as RenderClass);
    for (const cls of classes) {
      let pool = this.#pools.get(cls);
      if (!pool) {
        this.#pools.set(cls, (pool = new Pool(cls)));
        this.root.add(pool.mesh);
      }
      pool.show(shapes.filter((s) => s.meshes[cls]?.indices.length));
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const p of this.#pools.values()) p.dispose();
    this.#pools.clear();
  }
}

/** Where a shape lies in the vertex buffer, and its triangles with the numbers of that place. */
interface Slot { start: number; count: number; indices: Uint32Array }

const FIRST_SIZE = 40_000;

/** Vertices of many shapes in one buffer. New ones are appended; when it is full, only what is shown moves to a larger one. */
class Pool {
  readonly mesh: Mesh;
  readonly #cls: RenderClass;
  readonly #slots = new Map<SkylineShape, Slot>();
  #used = 0;
  #vertices = 0;
  #corners = 0;

  constructor(cls: RenderClass) {
    this.#cls = cls;
    this.mesh = new Mesh(new BufferGeometry(), cls === 'solid' ? skylineMaterial() : classMaterial(cls));
    this.mesh.name = `skyline ${cls}`;
    // It surrounds the viewer: there is always a part of it in the picture, and shadows do not reach this far.
    this.mesh.frustumCulled = this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.matrixAutoUpdate = false;
  }

  get triangles(): number {
    return this.mesh.visible ? this.mesh.geometry.drawRange.count / 3 : 0;
  }

  show(shapes: readonly SkylineShape[]): void {
    this.mesh.visible = shapes.length > 0;
    if (!shapes.length) return;
    let fresh = 0, corners = 0;
    for (const s of shapes) {
      const m = s.meshes[this.#cls]!;
      corners += m.indices.length;
      if (!this.#slots.has(s)) fresh += m.materials.length;
    }
    if (this.#used + fresh > this.#vertices || corners > this.#corners) this.#move(shapes, fresh, corners);
    const from = this.#used, g = this.mesh.geometry;
    for (const s of shapes) if (!this.#slots.has(s)) this.#write(s, s.meshes[this.#cls]!);
    if (this.#used > from) for (const [name, , size] of LAYOUT) {
      const a = g.getAttribute(name) as BufferAttribute;
      a.addUpdateRange(from * size, (this.#used - from) * size);
      a.needsUpdate = true;
    }
    const index = g.index!, list = index.array as Uint32Array;
    let n = 0;
    for (const s of shapes) {
      const { indices } = this.#slots.get(s)!;
      list.set(indices, n);
      n += indices.length;
    }
    index.clearUpdateRanges();
    index.addUpdateRange(0, n);
    index.needsUpdate = true;
    g.setDrawRange(0, n);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }

  /** To new buffers with room for `fresh` more vertices; shapes that are not shown stay behind. */
  #move(shapes: readonly SkylineShape[], fresh: number, corners: number): void {
    const last = this.mesh.geometry, g = new BufferGeometry(), kept = shapes.filter((s) => this.#slots.has(s)), slots = new Map(this.#slots);
    const need = kept.reduce((n, s) => n + slots.get(s)!.count, fresh);
    this.#vertices = Math.max(FIRST_SIZE, Math.ceil(need * 1.6));
    this.#corners = Math.max(FIRST_SIZE * 2, Math.ceil(corners * 1.4));
    for (const [name, Type, size, normalized] of LAYOUT) {
      const to = new Type(this.#vertices * size), from = (last.getAttribute(name) as BufferAttribute | undefined)?.array;
      let at = 0;
      for (const s of kept) {
        const { start, count } = slots.get(s)!;
        to.set(from!.subarray(start * size, (start + count) * size), at);
        at += count * size;
      }
      g.setAttribute(name, new BufferAttribute(to, size, normalized));
    }
    g.setIndex(new BufferAttribute(new Uint32Array(this.#corners), 1));
    this.#slots.clear();
    this.#used = 0;
    for (const s of kept) this.#claim(s, s.meshes[this.#cls]!);
    this.mesh.geometry = g;
    last.dispose();
  }

  #claim(s: SkylineShape, m: MeshData): number {
    const start = this.#used, count = m.materials.length;
    this.#slots.set(s, { start, count, indices: m.indices.map((i) => i + start) });
    this.#used += count;
    return start;
  }

  #write(s: SkylineShape, m: MeshData): void {
    const g = this.mesh.geometry, at = this.#claim(s, m), n = m.materials.length, c = Math.cos(s.yaw), k = Math.sin(s.yaw), { positions, normals } = m;
    const data = (name: string): Float32Array | Uint8Array | Int16Array => (g.getAttribute(name) as BufferAttribute).array as Float32Array | Uint8Array | Int16Array;
    const position = data('position'), normal = data('normal'), flood = data('flood'), lamp = new Color(s.floodlight ?? 0);
    for (let v = 0, i = 0, o = at * 3, f = at * 4; v < n; v++, i += 3, o += 3, f += 4) {
      const x = positions[i]!, y = positions[i + 1]!, z = positions[i + 2]!, nx = normals[i]!, nz = normals[i + 2]!;
      position[o] = s.x + x * c + z * k;
      position[o + 1] = s.y + y;
      position[o + 2] = s.z + z * c - x * k;
      normal[o] = nx * c + nz * k;
      normal[o + 1] = normals[i + 1]!;
      normal[o + 2] = nz * c - nx * k;
      flood[f] = lamp.r * 255;
      flood[f + 1] = lamp.g * 255;
      flood[f + 2] = lamp.b * 255;
      flood[f + 3] = Math.min(1, Math.max(0, y / s.height)) * 255;
    }
    const thin = data('thin'), slim = this.#cls === 'solid' ? s.thin : null;
    if (!slim) thin.fill(0, at * 4, (at + n) * 4);
    else for (let i = 0, o = at * 4; i < n * 4; i += 4, o += 4) {
      thin[o] = slim[i]! * c + slim[i + 2]! * k;
      thin[o + 1] = slim[i + 1]!;
      thin[o + 2] = slim[i + 2]! * c - slim[i]! * k;
      thin[o + 3] = slim[i + 3]!;
    }
    data('uv').set(m.uvs, at * 2);
    data('color').set(m.colors, at * 4);
    data('material').set(m.materials, at);
  }
}
