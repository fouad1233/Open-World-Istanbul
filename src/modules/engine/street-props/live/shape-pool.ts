import { BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Sphere, type Group } from 'three/webgpu';
import type { RenderClass } from '@contracts';
import type { PropShape } from '@contracts/ext/street-props.ts';
import { classMaterial, meshGeometry, shrinkingMaterial, signGeometry } from '@kit/render/index.ts';
import { slotOf } from '../shapes/kinds.ts';

export interface Part { cls: RenderClass; geometry: BufferGeometry }

/** All visible copies of one prop at one level of detail: one instanced mesh per render class, filled anew whenever the view moves. */
class Copies {
  count = 0;
  #parts: Part[];
  #meshes: InstancedMesh[] = [];
  #matrices = new Float32Array(16 * 16);
  /** Where each copy stands and how far it is drawn, see `shrinkingMaterial`. */
  #feet = new Float32Array(16 * 4);
  #foot: InstancedBufferAttribute | null = null;
  #changed = 0;
  readonly #root: Group;
  readonly #shadow: number;

  /** `shadow` = thickness in metres of what throws one, 0 = none. */
  constructor(root: Group, parts: Part[], shadow: number) {
    this.#root = root;
    this.#parts = parts;
    this.#shadow = shadow;
  }

  add(x: number, y: number, z: number, yaw: number, scale: number, end: number): void {
    const o = this.count++ * 16;
    if (o >= this.#matrices.length) this.#grow();
    const m = this.#matrices, c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
    m[o] = c;
    m[o + 2] = -s;
    m[o + 5] = scale;
    m[o + 8] = s;
    m[o + 10] = c;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
    const f = this.#feet, q = o / 4;
    f[q] = x;
    f[q + 1] = y;
    f[q + 2] = z;
    f[q + 3] = end;
  }

  /** `radius` around the camera holds all copies. */
  send(x: number, y: number, z: number, radius: number): void {
    if (this.count && (!this.#meshes.length || this.#meshes[0]!.instanceMatrix.array !== this.#matrices)) this.#create();
    for (const mesh of this.#meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      mesh.boundingSphere!.center.set(x, y, z);
      mesh.boundingSphere!.radius = radius;
    }
    const matrix = this.#meshes[0]?.instanceMatrix;
    if (matrix && (this.count || this.#changed)) {
      matrix.clearUpdateRanges();
      matrix.addUpdateRange(0, Math.max(1, this.count) * 16);
      matrix.needsUpdate = true;
      this.#foot!.clearUpdateRanges();
      this.#foot!.addUpdateRange(0, Math.max(1, this.count) * 4);
      this.#foot!.needsUpdate = true;
    }
    this.#changed = this.count;
  }

  #grow(): void {
    const next = new Float32Array(this.#matrices.length * 2);
    next.set(this.#matrices);
    this.#matrices = next;
    const feet = new Float32Array(next.length / 4);
    feet.set(this.#feet);
    this.#feet = feet;
  }

  #create(): void {
    this.#drop();
    const matrix = new InstancedBufferAttribute(this.#matrices, 16).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.#foot = new InstancedBufferAttribute(this.#feet, 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.#meshes = this.#parts.map(({ cls, geometry: shape }) => {
      // An own set of attributes: three.js cannot exchange one of a geometry it has drawn already.
      const geometry = new BufferGeometry();
      for (const [name, a] of Object.entries(shape.attributes)) geometry.setAttribute(name, a);
      geometry.setIndex(shape.index);
      geometry.setAttribute('foot', this.#foot!);
      const mesh = new InstancedMesh(geometry, shrinkingMaterial(classMaterial(cls)), 0);
      mesh.instanceMatrix = matrix;
      mesh.boundingSphere = new Sphere();
      mesh.castShadow = this.#shadow > 0 && cls !== 'glass' && cls !== 'sign';
      mesh.userData.shadowSize = this.#shadow;
      mesh.receiveShadow = cls !== 'glass';
      mesh.matrixAutoUpdate = false;
      return mesh;
    });
    if (this.#meshes.length) this.#root.add(...this.#meshes);
  }

  #drop(): void {
    for (const m of this.#meshes) {
      m.removeFromParent();
      m.geometry.dispose();
      m.dispose();
    }
    this.#meshes = [];
  }

  get drawCalls(): number {
    return this.count ? this.#meshes.length : 0;
  }

  dispose(): void {
    this.#drop();
    for (const p of this.#parts) p.geometry.dispose();
    this.#parts = [];
  }
}

/** One kind of prop on the GPU: three levels of detail and its fixed texts. */
export class ShapePool {
  /** Levels that may still be built in this frame. Below zero: something is missing and the list must be made again. */
  static allowance = 0;
  readonly shape: PropShape;
  /** Metres to which level 0, level 1, level 2 and the texts are drawn. */
  readonly reach: readonly [number, number, number, number];
  readonly #levels: Array<Copies | null> = [null, null, null];
  #signs: Copies | null | undefined;
  readonly #parts: Array<Part[] | undefined> = [];
  readonly #root: Group;
  readonly #thick: number;

  constructor(shape: PropShape, root: Group) {
    this.shape = shape;
    this.#root = root;
    const { min, max } = shape, size = Math.max(max[1] - Math.min(0, min[1]), (max[0] - min[0]) * 0.8, (max[2] - min[2]) * 0.8), end = Math.min(420, 34 + size * 40);
    // Even a thin post is seen in the second shadow map.
    this.#thick = Math.max(0.25, Math.min(max[0] - min[0], max[2] - min[2]));
    const near = Math.min(46, 12 + size * 5), middle = Math.min(end, 34 + size * 16);
    // A small thing is gone before its box would be all that is left.
    this.reach = [near, size < 1.2 ? end : middle, end, Math.min(75, 22 + size * 12)];
  }

  parts(level: number): Part[] {
    return (this.#parts[level] ??= Object.entries(this.shape.lods[level]!).map(([cls, mesh]) => ({ cls: cls as RenderClass, geometry: meshGeometry(mesh) })));
  }

  clear(): void {
    for (const l of this.#levels) if (l) l.count = 0;
    if (this.#signs) this.#signs.count = 0;
  }

  add(distance: number, stretch: number, x: number, y: number, z: number, yaw: number, scale: number): void {
    const [near, middle, end, text] = this.reach, d = distance / stretch;
    if (d > end) return;
    const level = d < near ? 0 : d < middle ? 1 : 2;
    let copies = this.#levels[level];
    if (!copies && ShapePool.allowance-- <= 0) return;
    if (!copies) this.#levels[level] = copies = new Copies(this.#root, this.parts(level), level < 2 && this.shape.max[1] > 0.6 ? this.#thick : 0);
    copies.add(x, y, z, yaw, scale, end * stretch);
    if (d > text || this.#signs === null) return;
    if (this.#signs === undefined) {
      const geometry = signGeometry(this.shape.signs.filter((s) => slotOf(s.text) < 0));
      this.#signs = geometry ? new Copies(this.#root, [{ cls: 'sign', geometry }], 0) : null;
      if (!this.#signs) return;
    }
    this.#signs.add(x, y, z, yaw, scale, text * stretch);
  }

  send(x: number, y: number, z: number, stretch: number): void {
    this.#levels.forEach((l, i) => l?.send(x, y, z, this.reach[i]! * stretch + 15));
    this.#signs?.send(x, y, z, this.reach[3] * stretch + 15);
  }

  get drawCalls(): number {
    return this.#levels.reduce((n, l) => n + (l?.drawCalls ?? 0), this.#signs?.drawCalls ?? 0);
  }

  get triangles(): number {
    return this.#levels.reduce((n, l, i) => n + (l?.count ? l.count * this.parts(i).reduce((s, p) => s + p.geometry.index!.count / 3, 0) : 0), 0);
  }

  dispose(): void {
    for (const l of this.#levels) l?.dispose();
    this.#signs?.dispose();
    for (const parts of this.#parts) for (const p of parts ?? []) p.geometry.dispose();
  }
}
