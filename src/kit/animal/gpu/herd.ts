import { DynamicDrawUsage, Group, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type DataArrayTexture, type DataTexture, type InstancedBufferGeometry } from 'three/webgpu';
import type { FamilyBake } from '../bake.ts';
import type { RigFamily } from '../species.ts';
import { animalMaterial, INSTANCE_FLOATS } from './material.ts';
import { familyTextures, lodGeometry } from './textures.ts';

/** What one animal looks like in this frame. Reuse one object for all. */
export interface AnimalFrame {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  /** 0 = open, 1 = shut. */
  eyes: number;
  /** `motionRow` of the running clip and of the one that fades out; `blend` = share of the second. */
  row: number;
  oldRow: number;
  blend: number;
  /** Row of the species inside its family. */
  species: number;
  lookYaw: number;
  lookPitch: number;
  /** Layer of the coat texture and a small difference in brightness, 0..0.5. */
  coat: number;
  tint: number;
}

export const animalFrame = (): AnimalFrame => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, eyes: 0, row: 0, oldRow: 0, blend: 0, species: 0, lookYaw: 0, lookPitch: 0, coat: 0, tint: 0.25 });

interface Batch { mesh: Mesh<InstancedBufferGeometry>; buffer: InstancedInterleavedBuffer; data: Float32Array; count: number }

/**
 * All animals of one family in two draw calls, near and far. Fill it again every frame:
 * `begin(x, y, z)`, `add(frame, near)` for each animal, `end()`. Positions are stored relative to the point given to `begin`,
 * so an ear stays sharp fifty kilometres from the origin.
 */
export class AnimalHerd {
  readonly group = new Group();
  readonly capacity: number;
  readonly #batches: [Batch, Batch];
  readonly #dispose: Array<() => void> = [];
  readonly #motion: DataTexture;
  #x = 0;
  #y = 0;
  #z = 0;

  constructor(family: RigFamily, bake: FamilyBake, coats: DataArrayTexture, capacity: number) {
    this.capacity = capacity;
    this.group.name = `animals-${family}`;
    const t = familyTextures(bake);
    this.#motion = t.motion;
    this.#batches = ([0, 1] as const).map((lod) => {
      const geometry = lodGeometry(bake, lod), data = new Float32Array(capacity * INSTANCE_FLOATS), buffer = new InstancedInterleavedBuffer(data, INSTANCE_FLOATS, 1);
      buffer.setUsage(DynamicDrawUsage);
      ['place', 'pose', 'clip', 'look'].forEach((name, i) => geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4)));
      geometry.instanceCount = 0;
      const material = animalMaterial(family, t.shapes[lod], t.motion, coats), mesh = new Mesh(geometry, material);
      mesh.name = `${this.group.name}-${lod ? 'far' : 'near'}`;
      // The bounds would have to follow the player every frame; the caller only adds what may be seen.
      mesh.frustumCulled = false;
      mesh.castShadow = lod === 0;
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.group.add(mesh);
      this.#dispose.push(() => geometry.dispose(), () => material.dispose(), () => t.shapes[lod].dispose());
      return { mesh, buffer, data, count: 0 };
    }) as unknown as [Batch, Batch];
    this.#dispose.push(() => t.motion.dispose());
  }

  get counts(): [near: number, far: number] {
    return [this.#batches[0].count, this.#batches[1].count];
  }

  /** The rows of the motion texture have been written again; for a handful of rows, not for the whole library. */
  moved(): void {
    this.#motion.needsUpdate = true;
  }

  begin(x: number, y: number, z: number): void {
    // Whole metres: the group moves in steps and never by a rounding error.
    this.#x = Math.round(x);
    this.#y = Math.round(y);
    this.#z = Math.round(z);
    this.group.position.set(this.#x, this.#y, this.#z);
    this.#batches[0].count = this.#batches[1].count = 0;
  }

  add(f: AnimalFrame, near: boolean): void {
    const b = this.#batches[near ? 0 : 1];
    if (b.count >= this.capacity) return;
    const d = b.data, o = b.count++ * INSTANCE_FLOATS;
    d[o] = f.x - this.#x;
    d[o + 1] = f.y - this.#y;
    d[o + 2] = f.z - this.#z;
    d[o + 3] = f.yaw;
    d[o + 4] = f.pitch;
    d[o + 5] = f.roll;
    d[o + 6] = f.scale;
    d[o + 7] = f.eyes;
    d[o + 8] = f.row;
    d[o + 9] = f.oldRow;
    d[o + 10] = f.blend;
    d[o + 11] = f.species;
    d[o + 12] = f.lookYaw;
    d[o + 13] = f.lookPitch;
    d[o + 14] = f.coat + f.tint;
  }

  end(): void {
    for (const b of this.#batches) {
      b.mesh.visible = b.count > 0;
      b.mesh.geometry.instanceCount = b.count;
      if (!b.count) continue;
      b.buffer.clearUpdateRanges();
      b.buffer.addUpdateRange(0, b.count * INSTANCE_FLOATS);
      b.buffer.needsUpdate = true;
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.#dispose) d();
  }
}

/** Animals whose bones come from `LiveBeast`: `frame.row` = their place in the small texture. One more draw call, only while they are there. */
export class LiveHerd {
  readonly herd: AnimalHerd;
  readonly rows: Uint16Array;

  constructor(bake: FamilyBake, coats: DataArrayTexture, places: number) {
    this.rows = new Uint16Array(places * bake.motionWidth * 4);
    this.herd = new AnimalHerd(bake.family, { ...bake, motion: this.rows, motionHeight: places }, coats, places);
    this.herd.group.name += '-live';
  }
}
