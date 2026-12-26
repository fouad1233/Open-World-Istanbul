import { type DataArrayTexture, Group, type InstancedBufferAttribute, type InstancedBufferGeometry, Mesh, type PerspectiveCamera } from 'three/webgpu';
import type { TileKey } from '@contracts';
import type { PlantBlocks } from '@contracts/ext/vegetation.ts';
import { SHAPES } from '@kit/plants/index.ts';
import { BLOCK, scaleOf, shapeOf } from './instance.ts';
import { leafMaterial } from './leaf-material.ts';
import { pictureMaterial } from './picture-material.ts';
import type { PictureAtlas } from './picture-atlas.ts';
import type { PlantScene } from './plant-nodes.ts';
import { blockTexture, type PlantPool } from './plant-pool.ts';
import { numberedQuads, send } from './quad-geometry.ts';
import { BLEND, LEAF_SHADOW, sizeFactor, TO_LOD1, TO_PICTURE } from './reach.ts';
import { QUADS } from './shapes.ts';
import type { ViewCone } from './view-cone.ts';

interface Batch { mesh: Mesh<InstancedBufferGeometry>; list: InstancedBufferAttribute; data: Float32Array; capacity: number; n: number }

/** The largest plant changes level this much later than a 12 m tree. */
const LARGEST = 1.5;
/** Height and distance factor per shape. */
const TALL = Float32Array.from(SHAPES, (s) => s.height), FACTOR = Float32Array.from(SHAPES, (s) => sizeFactor(s.height));

/**
 * All trees and bushes in six draw calls: leaves near, fewer leaves, pictures, far woods, and two kinds of shadow.
 * The processor only lists plants near the camera and blocks of 64 beyond; levels blend in the shaders.
 */
export class PlantField {
  readonly root = new Group();
  readonly #scene: PlantScene;
  readonly #pool: PlantPool;
  readonly #near: Batch;
  readonly #mid: Batch;
  readonly #leafShadow: Batch;
  readonly #pictures: Batch;
  readonly #pictureShadow: Batch;
  readonly #far: Batch | null = null;
  readonly #farBounds: Float32Array;
  /** 1 = the tile of this block is loaded and draws its own trees. */
  readonly #farCovered: Uint8Array;
  readonly #farTiles = new Map<TileKey, number[]>();
  readonly #farTexture: DataArrayTexture | null = null;
  #anchorX = NaN;
  #anchorZ = NaN;

  constructor(scene: PlantScene, pool: PlantPool, atlas: PictureAtlas, far: PlantBlocks & { tiles: Int16Array }) {
    this.root.name = 'vegetation';
    this.#scene = scene;
    this.#pool = pool;
    this.#near = this.#batch('plants-near', QUADS[0], 'plant', 4, 500, leafMaterial(scene, 0));
    this.#mid = this.#batch('plants-mid', QUADS[1], 'plant', 4, 2600, leafMaterial(scene, 1));
    this.#leafShadow = this.#batch('plants-leaf-shadow', QUADS[1], 'plant', 4, 900, leafMaterial(scene, 1, true), true);
    this.#pictures = this.#batch('plants-pictures', BLOCK, 'block', 1, pool.capacity, pictureMaterial(scene, atlas, pool.texture));
    this.#pictureShadow = this.#batch('plants-picture-shadow', BLOCK, 'block', 1, 1024, pictureMaterial(scene, atlas, pool.texture, { shadow: true }), true);
    const n = far.bounds.length / 5;
    this.#farBounds = far.bounds;
    this.#farCovered = new Uint8Array(n);
    if (!n) return;
    const layers = Math.ceil(n / BLOCK), data = new Float32Array(layers * BLOCK * BLOCK * 4).fill(-1);
    data.set(far.data);
    this.#farTexture = blockTexture(data, layers, 'far-woods');
    this.#far = this.#batch('far-woods', BLOCK, 'block', 1, n, pictureMaterial(scene, atlas, this.#farTexture, { lonely: true }));
    for (let i = 0; i < n; i++) {
      const key: TileKey = `${far.tiles[i * 2]!}_${far.tiles[i * 2 + 1]!}`, list = this.#farTiles.get(key);
      if (list) list.push(i);
      else this.#farTiles.set(key, [i]);
    }
  }

  #batch(name: string, quads: number, attribute: string, size: number, capacity: number, material: Mesh['material'], shadow = false): Batch {
    const { geometry, list } = numberedQuads(quads, attribute, size, capacity), mesh = new Mesh(geometry, material);
    mesh.name = name;
    // Culled plant by plant or block by block below.
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = !shadow;
    mesh.visible = false;
    this.root.add(mesh);
    return { mesh, list, data: list.array as Float32Array, capacity, n: 0 };
  }

  /** Plants on the screen per level, and blocks. */
  get counts(): string {
    return `${this.#near.n} / ${this.#mid.n} / ${this.#pictures.n * BLOCK} / far ${(this.#far?.n ?? 0) * BLOCK}, shadows ${this.#leafShadow.n} + ${this.#pictureShadow.n * BLOCK}`;
  }

  get drawCalls(): number {
    return this.root.children.filter((c) => c.visible).length;
  }

  get triangles(): number {
    return this.root.children.reduce((n, c) => n + (c.visible ? ((c as Mesh<InstancedBufferGeometry>).geometry.index!.count / 3) * (c as Mesh<InstancedBufferGeometry>).geometry.instanceCount : 0), 0);
  }

  /** A loaded tile plants its own trees. */
  cover(key: TileKey, loaded: boolean): void {
    for (const i of this.#farTiles.get(key) ?? []) this.#farCovered[i] = loaded ? 1 : 0;
  }

  /** Every frame. */
  look(camera: PerspectiveCamera): void {
    const { x, y, z } = camera.position, ax = Math.round(x / 512) * 512, az = Math.round(z / 512) * 512;
    if (ax !== this.#anchorX || az !== this.#anchorZ) {
      this.#anchorX = ax;
      this.#anchorZ = az;
      this.#scene.anchor.value.set(ax, 0, az);
      this.root.position.set(ax, 0, az);
    }
    this.#scene.eye.value.set(x - ax, y, z - az);
  }

  /** After the camera moved: which plants near it, which blocks beyond. Runs over thousands of blocks, so it takes no powers and makes no objects. */
  list(cone: ViewCone, shadowReach: number): void {
    const pool = this.#pool, bounds = pool.bounds, shown = pool.shown, data = pool.data, near = this.#near, mid = this.#mid, leafShadow = this.#leafShadow, pictures = this.#pictures, pictureShadow = this.#pictureShadow;
    const full = this.#scene.full.value * LARGEST, x = cone.x, y = cone.y, z = cone.z, ax = this.#anchorX, az = this.#anchorZ, leafEnd = TO_PICTURE * LARGEST, leafShadowEnd = LEAF_SHADOW * LARGEST;
    near.n = mid.n = leafShadow.n = pictures.n = pictureShadow.n = 0;
    for (let b = 0, o = 0; b < pool.end; b++, o += 5) {
      if (shown[b] === 0) continue;
      const cx = bounds[o]!, cy = bounds[o + 1]!, cz = bounds[o + 2]!, r = bounds[o + 3]!, dx = cx - x, dy = cy - y, dz = cz - z, gap = Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
      if (gap > bounds[o + 4]! * full) continue;
      const seen = cone.sees(cx, cy, cz, r);
      if (seen) pictures.data[pictures.n++] = b;
      if (gap < shadowReach && pictureShadow.n < pictureShadow.capacity) pictureShadow.data[pictureShadow.n++] = b;
      if (gap > leafEnd || (!seen && gap > leafShadowEnd)) continue;
      for (let i = b * BLOCK * 4, e = i + BLOCK * 4; i < e; i += 4) {
        const code = data[i + 3]!;
        if (code < 0) break;
        const shape = shapeOf(code), h = TALL[shape]! * scaleOf(code), f = FACTOR[shape]!, px = data[i]!, py = data[i + 1]!, pz = data[i + 2]!, ex = px - x, ey = py + h * 0.4 - y, ez = pz - z;
        const far = ex * ex + ey * ey + ez * ez, end = (TO_PICTURE + 2) * f;
        if (far > end * end) continue;
        const d = Math.sqrt(far) / f;
        if (d < LEAF_SHADOW && shadowReach > 0) write(leafShadow, px - ax, py, pz - az, code);
        if (!seen || !cone.sees(px, py + h * 0.5, pz, h * 0.75)) continue;
        if (d < TO_LOD1 + 1) write(near, px - ax, py, pz - az, code);
        if (d > TO_LOD1 * (1 - BLEND) - 1) write(mid, px - ax, py, pz - az, code);
      }
    }
    nearFirst(near, x - ax, z - az, TO_LOD1 * LARGEST);
    nearFirst(mid, x - ax, z - az, leafEnd);
    show(near);
    show(mid);
    show(leafShadow);
    show(pictures);
    show(pictureShadow);
  }

  listFar(cone: ViewCone): void {
    const far = this.#far, bounds = this.#farBounds, end = this.#scene.farEnd.value;
    if (!far) return;
    far.n = 0;
    for (let b = 0, o = 0; b < this.#farCovered.length; b++, o += 5) {
      if (this.#farCovered[b]) continue;
      const cx = bounds[o]!, cy = bounds[o + 1]!, cz = bounds[o + 2]!, r = bounds[o + 3]! + 10;
      if (Math.abs(cx - cone.x) - r > end || Math.abs(cz - cone.z) - r > end || !cone.sees(cx, cy, cz, r)) continue;
      far.data[far.n++] = b;
    }
    show(far);
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const c of this.root.children as Mesh<InstancedBufferGeometry>[]) {
      c.geometry.dispose();
      (c.material as { dispose(): void }).dispose();
    }
    this.#farTexture?.dispose();
  }
}

function write(b: Batch, x: number, y: number, z: number, code: number): void {
  if (b.n >= b.capacity) return;
  const o = b.n++ * 4, d = b.data;
  d[o] = x;
  d[o + 1] = y;
  d[o + 2] = z;
  d[o + 3] = code;
}

const STEPS = 24, starts = new Uint32Array(STEPS + 1), spare = new Float32Array(2600 * 4), step = new Uint8Array(2600);

/** Plants near the camera first, in rings: what they hide costs the graphics card nothing. */
function nearFirst(b: Batch, x: number, z: number, end: number): void {
  const d = b.data, n = b.n;
  starts.fill(0);
  for (let i = 0; i < n; i++) starts[(step[i] = Math.min(STEPS - 1, (Math.hypot(d[i * 4]! - x, d[i * 4 + 2]! - z) / end) * STEPS)) + 1]!++;
  for (let i = 0; i < STEPS; i++) starts[i + 1]! += starts[i]!;
  spare.set(d.subarray(0, n * 4));
  for (let i = 0; i < n; i++) {
    const to = starts[step[i]!]!++ * 4;
    for (let k = 0; k < 4; k++) d[to + k] = spare[i * 4 + k]!;
  }
}

function show(b: Batch): void {
  b.mesh.visible = b.n > 0;
  send(b.mesh.geometry, b.list, b.n);
}
