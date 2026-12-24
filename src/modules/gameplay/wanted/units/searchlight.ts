import { AdditiveBlending, ConeGeometry, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import { cameraPosition, float, normalWorld, positionWorld, uniform, uv } from 'three/tsl';
import type { GameContext, LightHandle, Point3 } from '@contracts';
import '@contracts/ext/vehicles.ts';

/** Half angle of the beam. */
const HALF = 0.085, DOWN = new Vector3(0, -1, 0), way = new Vector3();

/** A real spot light and the veil of dust it draws into the night air. */
export class Searchlight {
  readonly #lamp: LightHandle | null;
  readonly #veil: Mesh<ConeGeometry, MeshBasicNodeMaterial> | null = null;
  readonly #power = uniform(0);

  constructor({ services }: GameContext) {
    this.#lamp = services.tryGet('lights')?.add({ position: [0, 0, 0], color: '#dfeaff', intensity: 0, range: 130, when: 'always', direction: [0, -1, 0], angle: HALF * 1.25 }) ?? null;
    const scene = services.tryGet('render')?.scene;
    if (!scene) return;
    // Apex at the lamp, one metre long, opens downwards; the matrix stretches it.
    const shape = new ConeGeometry(Math.tan(HALF), 1, 40, 1, true).translate(0, -0.5, 0), material = new MeshBasicNodeMaterial({ color: '#cfe0ff', transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
    // Only the near side is drawn, so whoever stands in the light has no veil before the eyes. Dense at the lamp, thin at the ground, gone at the rim.
    const rim = normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().pow(1.6);
    material.opacityNode = uv().y.mul(0.8).add(0.2).pow(1.5).mul(rim).mul(float(0.5)).mul(this.#power);
    this.#veil = new Mesh(shape, material);
    this.#veil.frustumCulled = false;
    this.#veil.renderOrder = 5;
    scene.add(this.#veil);
  }

  /** `power` 0..1 */
  update(from: Point3, to: Point3, power: number): void {
    way.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const far = way.length() || 1;
    way.divideScalar(far);
    this.#power.value = power;
    if (this.#lamp) {
      this.#lamp.position.set(from.x, from.y, from.z);
      this.#lamp.direction?.copy(way);
      this.#lamp.intensity = 17000 * power;
      this.#lamp.visible = power > 0.01;
    }
    if (!this.#veil) return;
    this.#veil.visible = power > 0.01;
    this.#veil.position.set(from.x, from.y, from.z);
    this.#veil.quaternion.setFromUnitVectors(DOWN, way);
    this.#veil.scale.set(far, far, far);
  }

  dispose(): void {
    this.#lamp?.remove();
    this.#veil?.removeFromParent();
    this.#veil?.geometry.dispose();
    this.#veil?.material.dispose();
  }
}
