import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Sphere, Vector3, type BufferGeometry, type Color } from 'three/webgpu';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import { farGeometry, farMaterial } from './far-material.ts';
import { copiesOf, type LampState } from './lamp-material.ts';

/** All distant copies of one vehicle at one level: one draw call. */
export class FarBatch {
  readonly root = new Group();
  readonly #model: VehicleModel;
  readonly #shadow: boolean;
  readonly #geometry: BufferGeometry;
  #mesh: InstancedMesh | null = null;
  #capacity = 0;
  #count = 0;
  #matrices = new InstancedBufferAttribute(new Float32Array(0), 16);
  #colors = new InstancedBufferAttribute(new Float32Array(0), 3);
  #lampA = copiesOf(new Float32Array(0));
  #lampB = copiesOf(new Float32Array(0));
  /** What has to be sent to the GPU again. */
  #moved = false;
  #tinted = false;
  #switched = false;

  constructor(key: string, model: VehicleModel, shadow: boolean) {
    this.#model = model;
    this.#shadow = shadow;
    this.root.name = `${key} far`;
    this.#geometry = farGeometry(model.data.nodes[0]!.meshes, model.lampMesh);
    this.#grow(4);
  }

  begin(): void {
    this.#count = 0;
  }

  add(matrix: Matrix4, color: Color, lamps: LampState): void {
    const i = this.#count++;
    if (i >= this.#capacity) this.#grow(this.#capacity * 2);
    this.#moved = write(this.#matrices.array as Float32Array, i * 16, matrix.elements) || this.#moved;
    this.#tinted = write3(this.#colors.array as Float32Array, i * 3, color.r, color.g, color.b) || this.#tinted;
    const [a, b] = lamps;
    const first = write4(this.#lampA.array as Float32Array, i * 4, a.x, a.y, a.z, a.w), second = write4(this.#lampB.array as Float32Array, i * 4, b.x, b.y, b.z, b.w);
    this.#switched ||= first || second;
  }

  /** False = nobody uses it now. */
  end(): boolean {
    this.#mesh!.count = this.#count;
    this.root.visible = this.#count > 0;
    if (this.#moved) this.#matrices.needsUpdate = true;
    if (this.#tinted) this.#colors.needsUpdate = true;
    if (this.#switched) this.#lampA.needsUpdate = this.#lampB.needsUpdate = true;
    this.#moved = this.#tinted = this.#switched = false;
    return this.#count > 0;
  }

  get triangles(): number {
    return this.#model.data.triangles * this.#count;
  }

  #grow(capacity: number): void {
    const larger = (old: InstancedBufferAttribute, size: number): InstancedBufferAttribute => {
      const next = new InstancedBufferAttribute(new Float32Array(capacity * size), size);
      (next.array as Float32Array).set(old.array as Float32Array);
      return next.setUsage(DynamicDrawUsage);
    };
    this.#matrices = larger(this.#matrices, 16);
    this.#colors = larger(this.#colors, 3);
    this.#lampA = larger(this.#lampA, 4);
    this.#lampB = larger(this.#lampB, 4);
    this.#capacity = capacity;
    this.#moved = this.#tinted = this.#switched = true;
    this.#release();
    // A buffer that grows is a new buffer: the geometry belongs to this batch alone.
    const geometry = this.#geometry.clone();
    geometry.setAttribute('paint', this.#colors);
    geometry.setAttribute('lampA', this.#lampA);
    geometry.setAttribute('lampB', this.#lampB);
    const mesh = new InstancedMesh(geometry, farMaterial(), 0);
    mesh.instanceMatrix = this.#matrices;
    mesh.count = this.#count;
    mesh.frustumCulled = false;
    mesh.boundingSphere = new Sphere(new Vector3(), Infinity);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = mesh.receiveShadow = this.#shadow;
    this.root.add(mesh);
    this.#mesh = mesh;
  }

  #release(): void {
    this.#mesh?.removeFromParent();
    this.#mesh?.dispose();
    this.#mesh?.geometry.dispose();
    this.#mesh = null;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.#release();
    this.#geometry.dispose();
  }
}

function write(out: Float32Array, at: number, values: ArrayLike<number>): boolean {
  let changed = false;
  for (let i = 0; i < values.length; i++) {
    const v = Math.fround(values[i]!);
    if (out[at + i] === v) continue;
    out[at + i] = v;
    changed = true;
  }
  return changed;
}

function write3(out: Float32Array, at: number, x: number, y: number, z: number): boolean {
  const [a, b, c] = [Math.fround(x), Math.fround(y), Math.fround(z)];
  if (out[at] === a && out[at + 1] === b && out[at + 2] === c) return false;
  out[at] = a;
  out[at + 1] = b;
  out[at + 2] = c;
  return true;
}

function write4(out: Float32Array, at: number, x: number, y: number, z: number, w: number): boolean {
  const d = Math.fround(w), changed = write3(out, at, x, y, z) || out[at + 3] !== d;
  out[at + 3] = d;
  return changed;
}
