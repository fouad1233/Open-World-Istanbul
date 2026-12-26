import { BufferAttribute, Sphere, Vector3, type BufferGeometry } from 'three/webgpu';
import type { ModelAnchor, ModelData, ModelLight, ModelNode, RenderClass } from '@contracts';
import { blocksOf } from '@kit/render/blocks.ts';
import { meshGeometry, signGeometry } from '@kit/render/index.ts';
import { mergeModel, restMatrices } from './merge.ts';

export interface Part {
  cls: RenderClass;
  geometry: BufferGeometry;
}

export interface Repeat {
  /** Node the copies hang on. */
  parent: string;
  /** Column-major 4x4: relative to the parent node, or to the model when nothing moves. */
  matrices: Float32Array;
  parts: Part[];
}

export type NodeFrame = Pick<ModelNode, 'name' | 'parent' | 'position' | 'rotation'>;

/** Static models wider than this (radius) and heavier than this per class are cut into blocks: along a wall of 400 m only the near end is in view. */
const WIDE = 40, HEAVY = 9000, BLOCK = 48;

/** GPU data of one model, shared by all its copies. The big arrays of the source are not kept. */
export class ModelAsset {
  readonly nodes: readonly NodeFrame[];
  readonly anchors: ReadonlyMap<string, ModelAnchor>;
  readonly lights: readonly ModelLight[];
  readonly parts: Part[] = [];
  readonly repeats: Repeat[] = [];
  /** All texts of the model; null without signs or without a page. */
  signs: BufferGeometry | null = null;
  /** Whole model with some room for open doors. */
  readonly bounds: Sphere;
  bytes = 0;
  /** True when nodes can turn: the parts are skinned meshes then. */
  readonly moving: boolean;
  users = 0;
  readonly #work: Generator<undefined, void>;

  /** `piecemeal` = somebody will call `advance` until everything is there; a landmark takes too long for one picture. */
  constructor(data: ModelData, moving: boolean, piecemeal = false) {
    this.moving = moving && data.nodes.length > 1;
    this.nodes = data.nodes.map(({ name, parent, position, rotation }) => ({ name, parent, position, rotation }));
    this.anchors = new Map(data.anchors.map((a) => [a.name, a]));
    this.lights = data.lights;
    const { min, max } = data.bounds, lo = new Vector3(...min), hi = new Vector3(...max), reach = hi.distanceTo(lo) / 2;
    this.bounds = new Sphere(lo.clone().add(hi).multiplyScalar(0.5), reach * (this.moving ? 1.25 : 1) + 0.05);
    this.#work = this.#build(data, reach);
    if (!piecemeal) while (this.advance());
  }

  /** The next piece of the geometry; false = all of it is there. */
  advance(): boolean {
    return !this.#work.next().done;
  }

  *#build(data: ModelData, reach: number): Generator<undefined, void> {
    const { meshes, repeats } = mergeModel(data, this.moving);
    yield;
    for (const [cls, { data: mesh, bones }] of meshes) {
      const geometry = meshGeometry(mesh);
      if (bones) {
        // three.js blends four bones per vertex; ours has one, with all the weight.
        const n = bones.length, index = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
        for (let i = 0; i < n; i++) {
          index[i * 4] = bones[i]!;
          weight[i * 4] = 255;
        }
        geometry.setAttribute('skinIndex', new BufferAttribute(index, 4));
        geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4, true));
      }
      if (!this.moving && reach > WIDE && mesh.indices.length > HEAVY * 3) {
        yield;
        for (const block of blocksOf(geometry, Math.max(BLOCK, reach / 3))) this.parts.push({ cls, geometry: block });
      } else this.parts.push({ cls, geometry });
      yield;
    }
    const rest = this.moving ? null : restMatrices(data.nodes);
    for (const { node, matrices } of repeats) {
      const parent = node.parent ?? 'root', base = rest?.get(parent);
      const own = matrices.slice();
      if (base) for (let i = 0; i < own.length; i += 16) multiplyInto(base, own, i);
      this.repeats.push({ parent, matrices: own, parts: Object.entries(node.meshes).map(([cls, mesh]) => ({ cls: cls as RenderClass, geometry: meshGeometry(mesh) })) });
    }
    this.signs = signGeometry(data.signs);
    yield;

    const counted = new Set<unknown>();
    for (const { geometry } of this.allParts()) {
      // Blocks know their own.
      geometry.boundingSphere ??= this.bounds.clone();
      for (const a of Object.values(geometry.attributes)) if (!counted.has(a)) {
        counted.add(a);
        this.bytes += a.array.byteLength;
      }
      this.bytes += geometry.index?.array.byteLength ?? 0;
    }
    for (const r of this.repeats) for (const p of r.parts) p.geometry.computeBoundingSphere();
  }

  *allParts(): Generator<Part> {
    yield* this.parts;
    for (const r of this.repeats) yield* r.parts;
  }

  dispose(): void {
    for (const { geometry } of this.allParts()) geometry.dispose();
    this.signs?.dispose();
  }
}

/** m[at] = base * m[at] for a 3x4 base and a 4x4 matrix in a list. */
function multiplyInto(base: Float64Array, m: Float32Array, at: number): void {
  for (let c = 0; c < 4; c++) {
    const x = m[at + c * 4]!, y = m[at + c * 4 + 1]!, z = m[at + c * 4 + 2]!, w = c === 3 ? 1 : 0;
    for (let r = 0; r < 3; r++) m[at + c * 4 + r] = base[r]! * x + base[3 + r]! * y + base[6 + r]! * z + base[9 + r]! * w;
  }
}
