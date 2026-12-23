import { InstancedMesh, Matrix4, Quaternion, Vector3, type Object3D } from 'three/webgpu';
import { classMaterial, meshGeometry } from '@kit/render/index.ts';
import type { Look } from './looks.ts';

export interface Lying {
  look: Look;
  x: number;
  y: number;
  z: number;
  turn: { x: number; y: number; z: number; w: number };
}

const START = 16;
const matrix = new Matrix4(), position = new Vector3(), quaternion = new Quaternion(), ONE = new Vector3(1, 1, 1);

/** All things of one look in one draw call per material class. */
class Batch {
  readonly #look: Look;
  readonly #scene: Object3D;
  #meshes: InstancedMesh[] = [];
  #room = 0;
  count = 0;

  constructor(look: Look, scene: Object3D) {
    this.#look = look;
    this.#scene = scene;
  }

  begin(wanted: number): void {
    this.count = 0;
    if (wanted <= this.#room) return;
    this.dispose();
    this.#room = Math.max(START, wanted * 2);
    this.#meshes = this.#look.meshes.map(([cls, data]) => {
      const mesh = new InstancedMesh(meshGeometry(data), classMaterial(cls), this.#room);
      mesh.name = `litter/${this.#look.key}`;
      // The copies lie all over the neighbourhood.
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      this.#scene.add(mesh);
      return mesh;
    });
  }

  put(thing: Lying): void {
    matrix.compose(position.set(thing.x, thing.y, thing.z), quaternion.set(thing.turn.x, thing.turn.y, thing.turn.z, thing.turn.w), ONE);
    for (const mesh of this.#meshes) mesh.setMatrixAt(this.count, matrix);
    this.count++;
  }

  end(): void {
    for (const mesh of this.#meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.#meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#meshes = [];
    this.#room = 0;
  }
}

/** Draws everything that lies around. Rewritten only when something has moved. */
export class Pile {
  readonly #scene: Object3D;
  readonly #batches = new Map<string, Batch>();
  readonly #wanted = new Map<string, number>();

  constructor(scene: Object3D) {
    this.#scene = scene;
  }

  draw(things: Iterable<Lying>): void {
    this.#wanted.clear();
    for (const { look } of things) this.#wanted.set(look.key, (this.#wanted.get(look.key) ?? 0) + 1);
    for (const [key, batch] of this.#batches) batch.begin(this.#wanted.get(key) ?? 0);
    for (const thing of things) {
      let batch = this.#batches.get(thing.look.key);
      if (!batch) {
        this.#batches.set(thing.look.key, (batch = new Batch(thing.look, this.#scene)));
        batch.begin(this.#wanted.get(thing.look.key)!);
      }
      batch.put(thing);
    }
    for (const batch of this.#batches.values()) batch.end();
  }

  dispose(): void {
    for (const batch of this.#batches.values()) batch.dispose();
    this.#batches.clear();
  }
}
