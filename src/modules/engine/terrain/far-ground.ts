import { Mesh, type DataTexture, type InstancedBufferAttribute, type InstancedBufferGeometry, type MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import type { FarData, JobMap, TileKey } from '@contracts';
import { parseTileKey } from '@core';
import { uploadOnce } from '@kit/render/upload-once.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { farMaterial } from './far-material.ts';
import { choosePatches, ROOT, type FarView } from './far-patches.ts';
import { gridGeometry } from './grid-geometry.ts';
import { CLASSES, flatTexture, HEIGHTS, NORMALS, TINTS } from './textures.ts';

/** Squares per side of one patch: 32 m each on the smallest patch, one tile. */
const CELLS = 16;
const CAPACITY = 900;
/** Tiles of plain land and sea drawn around the map, so the world does not end at a visible edge. */
const MARGIN = 24;

/** The city beyond the loaded tiles in one draw call. Whole tiles are left out as soon as they draw their own ground. */
export class FarGround {
  readonly mesh: Mesh;
  /** Averaged colours of the city, where they begin and how many metres they cover. */
  readonly picture: { tint: Texture; x: number; z: number; width: number; depth: number };
  readonly #textures: Texture[];
  readonly #geometry: InstancedBufferGeometry;
  readonly #area: { x0: number; z0: number; x1: number; z1: number };
  readonly #loaded = new Set<TileKey>();
  /** Loaded tiles per square of 1, 2, 4, 8 and 16 tiles. */
  readonly #taken: Array<Map<number, number>> = [];
  readonly #out = new Float32Array(CAPACITY * 3);
  readonly #view: FarView = { x: Infinity, z: Infinity, altitude: 0, radius: 0 };
  #dirty = true;
  /** Squares around the camera; the ones in view are copied to the card. */
  #chosen = 0;

  constructor({ surface: s }: JobMap['terrain/far']['out'], far: FarData, noise: DataTexture, table: DataTexture) {
    const g = far.ground;
    const heights = flatTexture(s.heights, s.width, s.height, HEIGHTS, 'far-heights'), normals = flatTexture(s.normals, s.width, s.height, NORMALS, 'far-normals');
    const tint = flatTexture(s.tint, s.tintWidth, s.tintHeight, TINTS, 'far-tint'), classes = flatTexture(g.data, g.width, g.height, CLASSES, 'far-classes');
    this.picture = { tint, x: g.x, z: g.z, width: g.width * g.cell, depth: g.height * g.cell };
    // The classes belong to the world, which reads them all the time; the others are of no more use here.
    for (const t of [heights, normals, tint]) uploadOnce(t);
    this.#textures = [heights, normals, tint, classes];
    const material = farMaterial({ ...s, heights, normals, tint, classes, noise, table, raster: g }, CELLS);
    this.#geometry = gridGeometry(CELLS, 1, CAPACITY);
    this.mesh = new Mesh(this.#geometry, material);
    this.mesh.name = 'terrain-far';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = false;
    const x0 = s.x / TILE_SIZE, z0 = s.z / TILE_SIZE;
    this.#area = { x0: x0 - MARGIN, z0: z0 - MARGIN, x1: x0 + ((s.width - 1) * s.cell) / TILE_SIZE + MARGIN, z1: z0 + ((s.height - 1) * s.cell) / TILE_SIZE + MARGIN };
    for (let side = 1; side <= ROOT; side *= 2) this.#taken.push(new Map());
  }

  get patches(): number {
    return this.#geometry.instanceCount;
  }

  /** Switches one tile of the far ground on or off. */
  cut(key: TileKey, loaded: boolean): void {
    if (this.#loaded.has(key) === loaded) return;
    if (loaded) this.#loaded.add(key);
    else this.#loaded.delete(key);
    const { tx, tz } = parseTileKey(key);
    this.#taken.forEach((m, level) => {
      const at = cellId(tx >> level, tz >> level);
      m.set(at, (m.get(at) ?? 0) + (loaded ? 1 : -1));
    });
    this.#dirty = true;
  }

  readonly #count = (tx: number, tz: number, side: number): number => {
    const level = 31 - Math.clz32(side);
    return this.#taken[level].get(cellId(tx >> level, tz >> level)) ?? 0;
  };

  /** `sees` tells whether a square with its middle at x, z and this half side can be in the picture. */
  update(x: number, z: number, altitude: number, radius: number, sees: (x: number, z: number, half: number) => boolean): void {
    this.#choose(x, z, altitude, radius);
    const patch = this.#geometry.getAttribute('square') as InstancedBufferAttribute, squares = this.#out;
    let n = 0;
    for (let i = 0; i < this.#chosen * 3; i += 3) {
      const side = squares[i + 2], half = (side * TILE_SIZE) / 2;
      if (sees(squares[i] * TILE_SIZE + half, squares[i + 1] * TILE_SIZE + half, half)) patch.setXYZW(n++, squares[i], squares[i + 1], side, 0);
    }
    this.#geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    patch.clearUpdateRanges();
    patch.addUpdateRange(0, n * 4);
    patch.needsUpdate = n > 0;
  }

  #choose(x: number, z: number, altitude: number, radius: number): void {
    const v = this.#view;
    if (!this.#dirty && Math.hypot(x - v.x, z - v.z) < 96 && Math.abs(altitude - v.altitude) < 40 + v.altitude * 0.1 && radius === v.radius) return;
    this.#dirty = false;
    v.x = x;
    v.z = z;
    v.altitude = altitude;
    v.radius = radius;
    this.#chosen = choosePatches(v, this.#area, this.#count, this.#out);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.#geometry.dispose();
    (this.mesh.material as MeshStandardNodeMaterial).dispose();
    for (const t of this.#textures) t.dispose();
  }
}

const cellId = (x: number, z: number): number => (x + 4096) * 8192 + z + 4096;
