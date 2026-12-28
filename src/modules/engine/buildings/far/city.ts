import { BufferAttribute, DataTexture, FloatType, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, NearestFilter, RGBAFormat, Sphere, Vector3, type Material, type PerspectiveCamera, type Texture } from 'three/webgpu';
import type { FarData, JobMap, QualityLevel, TileKey } from '@contracts';
import { parseTileKey } from '@core';
import { uploadOnce } from '@kit/render/upload-once.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { facadeUniforms as live } from '../facade-uniforms.ts';
import { CELL, CELLS, Horizon, ROOFS } from './horizon.ts';
import { farMaterial, FAR_ROW } from './material.ts';
import { mosqueGeometry, mosqueMaterial, MOSQUE_STRIDE } from './mosques.ts';
import { STEPS } from './pack.ts';

/** Boxes one frame can draw: 14 triangles each. */
const CAPACITY = 100_000;
/** Houses are left out at this share of the distances in `STEPS`, and mosques beyond these metres. */
const DETAIL: Record<QualityLevel, { steps: number; mosques: number }> = { low: { steps: 0.45, mosques: 4500 }, medium: { steps: 0.72, mosques: 7000 }, high: { steps: 0.85, mosques: 10_000 }, ultra: { steps: 1, mosques: 16_000 } };
/** Metres from the foot to the tip of a common minaret. */
const MINARET = 32;
/** Nearer tiles are always drawn: a straight street may show them. */
const OPEN = 900;
/** Up to here the horizon is made from squares of 128 m, beyond from whole tiles. */
const CLOSE = 1500;

interface Row { key: TileKey; index: number; x: number; z: number; high: number; hidden: boolean; /** Houses that rise above the ones in front, in steps of `STEPS`; -1 = all are drawn. */ above: number; loaded: boolean; mosques: number[] }

/** All buildings beyond the loaded tiles: one instanced draw call for houses, one for mosques. */
export class FarCity {
  readonly root = new Group();
  /** Without the boxes: those live in the texture. */
  readonly #data: Omit<JobMap['buildings/far']['out'], 'boxes'>;
  readonly #start: Uint32Array;
  readonly #rows: Row[] = [];
  readonly #byKey = new Map<TileKey, Row>();
  readonly #ids: InstancedBufferAttribute;
  readonly #mosques: InstancedInterleavedBuffer;
  readonly #textures: Texture[];
  readonly #boxes: Mesh<InstancedBufferGeometry, Material>;
  readonly #domes: Mesh<InstancedBufferGeometry, Material>;
  readonly #frustum = new Frustum();
  readonly #matrix = new Matrix4();
  readonly #last = new Matrix4();
  readonly #sphere = new Sphere(new Vector3(), 0);
  #dirty = true;
  /** Rows sorted by distance once in a while, so the nearest win when the buffer is full. */
  #sorted: Row[] = [];
  #at = { x: Infinity, z: Infinity };
  readonly #horizon = new Horizon();
  readonly #eye = new Vector3(Infinity, 0, 0);
  level: QualityLevel = 'high';

  constructor({ boxes: packed, ...data }: JobMap['buildings/far']['out'], far: FarData) {
    this.#data = data;
    this.#start = far.buildings.start;
    const texels = packed.length / 4, height = Math.max(1, Math.ceil(texels / FAR_ROW)), full = new Float32Array(FAR_ROW * height * 4);
    full.set(packed);
    const boxes = new DataTexture(full, FAR_ROW, height, RGBAFormat, FloatType);
    boxes.magFilter = boxes.minFilter = NearestFilter;
    boxes.name = 'buildings-far';
    uploadOnce(boxes).needsUpdate = true;
    this.#textures = [boxes];

    const g = new InstancedBufferGeometry();
    // Box with a saddle: x and z -1..1 at the corners, y 0 = foot, 1 = eaves, 2 = ridge.
    const { positions, normals, indices } = houseShape();
    g.setAttribute('position', new BufferAttribute(positions, 3));
    g.setAttribute('normal', new BufferAttribute(normals, 3));
    g.setIndex(new BufferAttribute(indices, 1));
    this.#ids = new InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
    g.setAttribute('box', this.#ids);
    this.#boxes = new Mesh(g, farMaterial(boxes));
    this.#boxes.name = 'buildings-far';

    const m = mosqueGeometry(), count = Math.max(1, data.mosques.length / MOSQUE_STRIDE);
    this.#mosques = new InstancedInterleavedBuffer(new Float32Array(count * MOSQUE_STRIDE), MOSQUE_STRIDE);
    m.setAttribute('site', new InterleavedBufferAttribute(this.#mosques, 4, 0));
    m.setAttribute('size', new InterleavedBufferAttribute(this.#mosques, 4, 4));
    this.#domes = new Mesh(m, mosqueMaterial());
    this.#domes.name = 'mosques-far';
    for (const mesh of [this.#boxes, this.#domes]) {
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
    }
    this.root.name = 'buildings-far';

    far.buildings.tiles.forEach((key, index) => {
      const { tx, tz } = parseTileKey(key), row: Row = { key, index, x: (tx + 0.5) * TILE_SIZE, z: (tz + 0.5) * TILE_SIZE, high: data.high[index], hidden: false, above: -1, loaded: false, mosques: [] };
      this.#rows.push(row);
      this.#byKey.set(key, row);
    });
    for (let k = 0; k < data.mosques.length; k += MOSQUE_STRIDE) {
      const i = data.mosques[k + 7];
      let lo = 0, hi = this.#rows.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (this.#start[mid] <= i) lo = mid;
        else hi = mid;
      }
      this.#rows[lo].mosques.push(k);
    }
    this.#sorted = this.#rows.slice();
  }

  get drawn(): number {
    return this.#boxes.geometry.instanceCount;
  }

  cut(key: TileKey, loaded: boolean): void {
    const row = this.#byKey.get(key);
    if (!row || row.loaded === loaded) return;
    row.loaded = loaded;
    this.#dirty = true;
  }

  /** Stands this tile behind nearer houses? For tiles that draw themselves. */
  hides(key: TileKey): boolean {
    return this.#byKey.get(key)?.hidden ?? false;
  }

  /** Runs again after some steps; the numbers change slowly. */
  #hide(eye: Vector3): boolean {
    if (Math.hypot(eye.x - this.#eye.x, eye.z - this.#eye.z) < 24 && Math.abs(eye.y - this.#eye.y) < 2) return false;
    this.#eye.copy(eye);
    // Two metres of reserve: the eye moves until this runs again.
    this.#horizon.reset(eye.y + 2);
    for (const row of this.#sorted) {
      const dx = row.x - eye.x, dz = row.z - eye.z;
      const away = Math.hypot(dx, dz) > OPEN, { rest, roofs } = this.#data;
      row.above = -1;
      row.hidden = away && this.#horizon.hides(dx, dz, row.high);
      if (row.hidden) continue;
      if (away) for (let s = STEPS.length - 1; s > 0 && row.above < 0; s--) if (this.#horizon.hides(dx, dz, rest[row.index * STEPS.length + s])) row.above = s;
      const at = row.index * ROOFS;
      if (Math.hypot(dx, dz) > CLOSE) this.#horizon.raise(dx, dz, roofs[at]);
      else for (let c = 0; c < CELLS * CELLS; c++) this.#horizon.raise(dx + ((c % CELLS) - (CELLS - 1) / 2) * CELL, dz + (Math.floor(c / CELLS) - (CELLS - 1) / 2) * CELL, roofs[at + 1 + c], CELL / 2);
    }
    return true;
  }

  /** Lists what the camera can see. Cheap enough for every frame, skipped while nothing moves. Returns whether `hides` may have changed. */
  update(camera: PerspectiveCamera, radius: number): boolean {
    this.#matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.#dirty && this.#matrix.equals(this.#last)) return false;
    this.#dirty = false;
    this.#last.copy(this.#matrix);
    const { x, y, z } = camera.position, f = this.#frustum;
    f.setFromProjectionMatrix(this.#matrix, camera.coordinateSystem, camera.reversedDepth);
    if (Math.hypot(x - this.#at.x, z - this.#at.z) > 300) {
      this.#at = { x, z };
      this.#sorted.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    }
    const changed = this.#hide(camera.position), detail = DETAIL[this.level];
    live.farReach.value = detail.steps;
    const ids = this.#ids.array as Float32Array, sites = this.#mosques.array as Float32Array, { order, steps, mosques } = this.#data;
    let n = 0, m = 0;
    for (const row of this.#sorted) {
      if (row.loaded || row.hidden) continue;
      const d = Math.hypot(row.x - x, row.z - z, Math.max(0, y - 40)) - TILE_SIZE * 0.7;
      if (d > radius) break;
      this.#sphere.center.set(row.x, row.high / 2, row.z);
      this.#sphere.radius = 365 + row.high / 2;
      if (!f.intersectsSphere(this.#sphere)) continue;
      let s = 0;
      while (s < STEPS.length - 1 && d > STEPS[s + 1] * detail.steps) s++;
      s = Math.max(s, row.above);
      const from = this.#start[row.index], count = Math.min(CAPACITY - n, steps[row.index * STEPS.length + s]);
      ids.set(order.subarray(from, from + count), n);
      n += count;
      if (d < detail.mosques) for (const k of row.mosques) {
        if (this.#horizon.hides(mosques[k] - x, mosques[k + 2] - z, mosques[k + 1] + MINARET)) continue;
        sites.set(mosques.subarray(k, k + MOSQUE_STRIDE), m * MOSQUE_STRIDE);
        m++;
      }
    }
    this.#show(this.#boxes, this.#ids, n, 1);
    this.#show(this.#domes, this.#mosques, m, MOSQUE_STRIDE);
    return changed;
  }

  #show(mesh: Mesh<InstancedBufferGeometry, Material>, a: InstancedBufferAttribute | InstancedInterleavedBuffer, n: number, stride: number): void {
    mesh.geometry.instanceCount = n;
    mesh.visible = n > 0;
    if (!n) return;
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * stride);
    a.needsUpdate = true;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const m of [this.#boxes, this.#domes]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    for (const t of this.#textures) t.dispose();
  }
}

function houseShape(): { positions: Float32Array; normals: Float32Array; indices: Uint16Array } {
  const p: number[] = [], n: number[] = [], i: number[] = [];
  const face = (nx: number, ny: number, nz: number, ...c: Array<readonly [number, number, number]>): void => {
    const base = p.length / 3;
    for (const v of c) {
      p.push(...v);
      n.push(nx, ny, nz);
    }
    for (let k = 2; k < c.length; k++) i.push(base, base + k - 1, base + k);
  };
  face(0, 0, 1, [-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]);
  face(0, 0, -1, [1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]);
  face(1, 0, 0, [1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]);
  face(-1, 0, 0, [-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]);
  // Hipped roof: ridge ends at x = -2 and 2 are placed by the shader.
  face(0, 1, 1, [-1, 1, 1], [1, 1, 1], [2, 2, 0], [-2, 2, 0]);
  face(0, 1, -1, [1, 1, -1], [-1, 1, -1], [-2, 2, 0], [2, 2, 0]);
  face(1, 1, 0, [1, 1, 1], [1, 1, -1], [2, 2, 0]);
  face(-1, 1, 0, [-1, 1, -1], [-1, 1, 1], [-2, 2, 0]);
  return { positions: Float32Array.from(p), normals: Float32Array.from(n), indices: Uint16Array.from(i) };
}
