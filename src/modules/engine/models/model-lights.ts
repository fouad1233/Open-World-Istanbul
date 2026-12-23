import { Matrix4, Vector3, type Object3D } from 'three/webgpu';
import type { LightHandle, LightService, ModelLight, Vec3 } from '@contracts';

/** Radians a spot light may be off before it is registered again: the handle can move but not turn. */
const TURN_LIMIT = 0.06;

function place(light: ModelLight, matrix: Matrix4): { position: Vector3; direction: Vector3 | null } {
  return {
    position: new Vector3(...light.position).applyMatrix4(matrix),
    direction: light.direction ? new Vector3(...light.direction).transformDirection(matrix) : null,
  };
}

function register(service: LightService, light: ModelLight, position: Vector3, direction: Vector3 | null): LightHandle {
  return service.add({ ...light, position: position.toArray(), direction: direction ? direction.toArray() as Vec3 : undefined });
}

/** Lights of copies that never move. */
export function addStaticLights(service: LightService, lights: readonly ModelLight[], root: Object3D, matrices: Float32Array): LightHandle[] {
  root.updateWorldMatrix(true, false);
  const out: LightHandle[] = [], m = new Matrix4();
  for (let i = 0; i < matrices.length; i += 16) {
    m.fromArray(matrices, i).premultiply(root.matrixWorld);
    for (const light of lights) {
      const { position, direction } = place(light, m);
      out.push(register(service, light, position, direction));
    }
  }
  return out;
}

/** Lights of one movable model; they follow its root. */
export class FollowingLights {
  on = true;
  readonly #service: LightService;
  readonly #lights: readonly ModelLight[];
  readonly #root: Object3D;
  readonly #handles: LightHandle[] = [];
  readonly #directions: Array<Vector3 | null> = [];
  readonly #last = new Matrix4().makeScale(0, 0, 0);

  constructor(service: LightService, lights: readonly ModelLight[], root: Object3D) {
    this.#service = service;
    this.#lights = lights;
    this.#root = root;
  }

  update(): void {
    const root = this.#root, visible = this.on && root.visible && root.parent !== null;
    for (const h of this.#handles) h.visible = visible;
    if (!visible) return;
    root.updateWorldMatrix(true, false);
    if (this.#last.equals(root.matrixWorld)) return;
    this.#last.copy(root.matrixWorld);
    this.#lights.forEach((light, i) => {
      const { position, direction } = place(light, root.matrixWorld), handle = this.#handles[i], old = this.#directions[i];
      if (handle && (!direction || !old || direction.angleTo(old) < TURN_LIMIT)) {
        handle.position.copy(position);
        return;
      }
      handle?.remove();
      this.#handles[i] = register(this.#service, light, position, direction);
      this.#directions[i] = direction;
    });
  }

  dispose(): void {
    for (const h of this.#handles) h.remove();
    this.#handles.length = 0;
  }
}
