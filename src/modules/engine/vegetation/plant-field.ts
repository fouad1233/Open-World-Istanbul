import { type DataArrayTexture, Group, type InstancedBufferAttribute, type InstancedBufferGeometry, Mesh, type PerspectiveCamera } from 'three/webgpu';
import type { TileKey } from '@contracts';
import type { PlantBlocks } from '@contracts/ext/vegetation.ts';
import { SHAPES } from '@kit/plants/index.ts';
import { uploadOnce } from '@kit/render/upload-once.ts';
import { BLOCK, scaleOf, shapeOf, turnOf } from './instance.ts';
import { leafMaterial } from './leaf-material.ts';
import { pictureMaterial } from './picture-material.ts';
import type { PictureAtlas } from './picture-atlas.ts';
import type { PlantScene } from './plant-nodes.ts';
import { nearFirst } from './near-first.ts';
import { blockTexture, COMES, WAITS, type PlantPool } from './plant-pool.ts';
import { numberedQuads, send } from './quad-geometry.ts';
import { FEWER, LATEST, ownFactor, PICTURE, SHADOW, sizeFactor } from './reach.ts';
import { QUADS } from './shapes.ts';
import { STALE, type ViewCone } from './view-cone.ts';

interface Batch { mesh: Mesh<InstancedBufferGeometry>; list: InstancedBufferAttribute; data: Float32Array; capacity: number; n: number }

/** The largest plant changes level this much later than a 12 m tree. */
const LARGEST = 1.5 * LATEST;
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
    this.#farTexture = uploadOnce(blockTexture(data, layers, 'far-woods'));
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

  /** Every frame, after the lists. */
  look(camera: PerspectiveCamera, lines: number): void {
    const { x, y, z } = camera.position;
    this.#scene.eye.value.set(x - this.#anchorX, y, z - this.#anchorZ);
    this.#scene.pixel.value = 2 / camera.projectionMatrix.elements[5] / lines;
  }

  /** Whole tiles near the camera. Only together with the lists that count from it: one picture with an old list draws every tree 512 m away. */
  #moor(x: number, z: number): void {
    this.#anchorX = Math.round(x / 512) * 512;
    this.#anchorZ = Math.round(z / 512) * 512;
    this.#scene.anchor.value.set(this.#anchorX, 0, this.#anchorZ);
    this.root.position.set(this.#anchorX, 0, this.#anchorZ);
  }

  /** After the camera moved: which plants near it, which blocks beyond. Runs over thousands of blocks, so it takes no powers and makes no objects. */
  list(cone: ViewCone, shadowReach: number): void {
    this.#moor(cone.x, cone.z);
    const pool = this.#pool, bounds = pool.bounds, shown = pool.shown, data = pool.data, near = this.#near, mid = this.#mid, leafShadow = this.#leafShadow, pictures = this.#pictures, pictureShadow = this.#pictureShadow;
    const full = this.#scene.full.value * LARGEST, x = cone.x, y = cone.y, z = cone.z, ax = this.#anchorX, az = this.#anchorZ, leafEnd = PICTURE[1] * LARGEST, leafShadowEnd = SHADOW[1] * LARGEST;
    near.n = mid.n = leafShadow.n = pictures.n = pictureShadow.n = 0;
    for (let b = 0, o = 0; b < pool.end; b++, o += 5) {
      const state = shown[b]!;
      if (state === 0 || state === WAITS) continue;
      const cx = bounds[o]!, cy = bounds[o + 1]!, cz = bounds[o + 2]!, r = bounds[o + 3]!, dx = cx - x, dy = cy - y, dz = cz - z, gap = Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
      if (gap > bounds[o + 4]! * full) continue;
      const seen = cone.sees(cx, cy, cz, r);
      if (seen) pictures.data[pictures.n++] = state === COMES ? -b - 1 : b;
      if (gap < shadowReach && pictureShadow.n < pictureShadow.capacity) pictureShadow.data[pictureShadow.n++] = b;
      if (gap > leafEnd || (!seen && gap > leafShadowEnd)) continue;
      for (let i = b * BLOCK * 4, e = i + BLOCK * 4; i < e; i += 4) {
        const code = data[i + 3]!;
        if (code < 0) break;
        const shape = shapeOf(code), h = TALL[shape]! * scaleOf(code), f = FACTOR[shape]! * ownFactor(turnOf(code)), px = data[i]!, py = data[i + 1]!, pz = data[i + 2]!, ex = px - x, ey = py + h * 0.4 - y, ez = pz - z;
        const far = ex * ex + ey * ey + ez * ez, end = PICTURE[1] * f + STALE;
        if (far > end * end) continue;
        // The list is up to STALE metres old when it is made again: a card must be in it before it has any size.
        const d = Math.sqrt(far) / f, spare = STALE / f, drawn = state === COMES ? -code - 1 : code;
        if (d < SHADOW[1] + spare && shadowReach > 0) write(leafShadow, px - ax, py, pz - az, code);
        if (!seen || !cone.sees(px, py + h * 0.5, pz, h * 0.75)) continue;
        if (d < FEWER[1] + spare) write(near, px - ax, py, pz - az, drawn);
        if (d > FEWER[0] - spare) write(mid, px - ax, py, pz - az, drawn);
      }
    }
    nearFirst(near.data, near.n, x - ax, z - az, FEWER[1] * LARGEST);
    nearFirst(mid.data, mid.n, x - ax, z - az, leafEnd);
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

function show(b: Batch): void {
  b.mesh.visible = b.n > 0;
  send(b.mesh.geometry, b.list, b.n);
}
