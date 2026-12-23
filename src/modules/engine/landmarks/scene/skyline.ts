import { BufferAttribute, BufferGeometry, Color, Group, Mesh } from 'three/webgpu';
import type { MeshData, RenderClass } from '@contracts';
import type { SilhouetteMeshes } from '@contracts/ext/landmarks.ts';
import { classMaterial } from '@kit/render/index.ts';
import { skylineMaterial } from './floodlight.ts';

/** One silhouette at its place. The object itself is the identity: the same one is written to the graphics card only once. */
export interface SkylineShape {
  meshes: SilhouetteMeshes;
  x: number;
  y: number;
  z: number;
  yaw: number;
  height: number;
  floodlight: string | null;
}

const LAYOUT = [['position', Float32Array, 3, false], ['normal', Float32Array, 3, false], ['uv', Float32Array, 2, false], ['color', Uint8Array, 4, true], ['material', Float32Array, 1, false], ['flood', Uint8Array, 4, true]] as const;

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

/** Vertices of many shapes in one buffer. New ones are appended; when it is full, only what is shown moves to a new one. */
class Pool {
  readonly mesh: Mesh;
  readonly #cls: RenderClass;
  /** First vertex of every shape in the buffer. */
  readonly #start = new Map<SkylineShape, number>();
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
    const size = (list: readonly SkylineShape[], of: (m: MeshData) => number): number => list.reduce((n, s) => n + of(s.meshes[this.#cls]!), 0);
    const corners = size(shapes, (m) => m.indices.length);
    let fresh = shapes.filter((s) => !this.#start.has(s));
    if (this.#used + size(fresh, (m) => m.materials.length) > this.#vertices || corners > this.#corners) {
      fresh = [...shapes];
      this.#grow(Math.ceil(size(shapes, (m) => m.materials.length) * 1.5) + 4096, Math.ceil(corners * 1.4) + 12_000);
    }
    const from = this.#used, g = this.mesh.geometry;
    for (const s of fresh) this.#write(s, s.meshes[this.#cls]!);
    if (this.#used > from) for (const [name, , size] of LAYOUT) {
      const a = g.getAttribute(name) as BufferAttribute;
      a.addUpdateRange(from * size, (this.#used - from) * size);
      a.needsUpdate = true;
    }
    const index = g.index!, list = index.array as Uint32Array;
    let n = 0;
    for (const s of shapes) {
      const start = this.#start.get(s)!, { indices } = s.meshes[this.#cls]!;
      for (let i = 0; i < indices.length; i++) list[n++] = indices[i]! + start;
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

  #grow(vertices: number, corners: number): void {
    this.mesh.geometry.dispose();
    const g = (this.mesh.geometry = new BufferGeometry());
    for (const [name, Type, size, normalized] of LAYOUT) g.setAttribute(name, new BufferAttribute(new Type(vertices * size), size, normalized));
    g.setIndex(new BufferAttribute(new Uint32Array(corners), 1));
    this.#vertices = vertices;
    this.#corners = corners;
    this.#used = 0;
    this.#start.clear();
  }

  #write(s: SkylineShape, m: MeshData): void {
    const g = this.mesh.geometry, at = this.#used, n = m.materials.length, c = Math.cos(s.yaw), k = Math.sin(s.yaw);
    const data = (name: string): Float32Array | Uint8Array => (g.getAttribute(name) as BufferAttribute).array as Float32Array | Uint8Array;
    const position = data('position'), normal = data('normal'), flood = data('flood'), lamp = new Color(s.floodlight ?? 0);
    for (let v = 0; v < n; v++) {
      const i = v * 3, o = (at + v) * 3, [x, y, z] = [m.positions[i]!, m.positions[i + 1]!, m.positions[i + 2]!], [nx, nz] = [m.normals[i]!, m.normals[i + 2]!];
      position[o] = s.x + x * c + z * k;
      position[o + 1] = s.y + y;
      position[o + 2] = s.z + z * c - x * k;
      normal[o] = nx * c + nz * k;
      normal[o + 1] = m.normals[i + 1]!;
      normal[o + 2] = nz * c - nx * k;
      flood.set([lamp.r * 255, lamp.g * 255, lamp.b * 255, Math.min(1, Math.max(0, y / s.height)) * 255], (at + v) * 4);
    }
    data('uv').set(m.uvs, at * 2);
    data('color').set(m.colors, at * 4);
    data('material').set(m.materials, at);
    this.#start.set(s, at);
    this.#used += n;
  }
}
