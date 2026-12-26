import { DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicNodeMaterial, PlaneGeometry, type PerspectiveCamera, type Scene } from 'three/webgpu';
import { length, smoothstep, uv, vec3 } from 'three/tsl';
import type { EntityKind, EntityRef, GameContext } from '@contracts';

const MOST = 64;
/** Metres around the camera in which people and animals stand on a shade of their own. */
const REACH = 28;
/** Metres above the ground, and radius of the shade per metre of radius of the body. */
const LIFT = 0.03, WIDTH = 1.5;
const KINDS: readonly EntityKind[] = ['player', 'npc', 'animal'];

/** Half width of the shade; none for what is in the air or under water. */
export function shadeOf(entity: EntityRef, ground: number): number {
  const above = Math.abs(entity.position.y - ground);
  return above > 0.35 || !entity.alive ? 0 : Math.min(0.75, Math.max(0.16, entity.radius * WIDTH)) * (1 - above / 0.5);
}

/** The place under a body where the sky does not reach: one draw call for everybody near, no pass, no texture. */
export class Feet {
  readonly mesh: InstancedMesh;
  readonly #ctx: GameContext;
  readonly #scene: Scene;
  readonly #at = new Matrix4();

  constructor(ctx: GameContext, scene: Scene) {
    this.#ctx = ctx;
    this.#scene = scene;
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    m.name = 'shade under feet';
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = -2;
    m.colorNode = vec3(0);
    m.opacityNode = smoothstep(1, 0.1, length(uv().sub(0.5).mul(2))).mul(0.75);
    this.mesh = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m, MOST);
    this.mesh.name = 'shades under feet';
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = -1;
    scene.add(this.mesh);
  }

  update(camera: PerspectiveCamera, ground: (x: number, z: number) => number): void {
    const near = this.#ctx.services.tryGet('entities')?.near(camera.position, REACH, KINDS), { mesh } = this;
    let n = 0;
    if (near) for (const entity of near) {
      if (n >= MOST) break;
      const { x, z } = entity.position, y = ground(x, z), r = shadeOf(entity, y);
      if (r > 0) this.#at.makeScale(r, 1, r).setPosition(x, y + LIFT, z).toArray(mesh.instanceMatrix.array, n++ * 16);
    }
    mesh.count = n;
    if (!n) return void mesh.removeFromParent();
    if (!mesh.parent) this.#scene.add(mesh);
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
  }
}
