import { DirectionalLight, Vector3, type Node, type PerspectiveCamera, type Scene } from 'three/webgpu';
import { positionWorld, renderGroup, uniform } from 'three/tsl';
import type { QualityPreset } from '@contracts';
import { SunShadow } from './cascades.ts';

/** The one light with shadows: the sun by day, the moon at night. */
export class SunLight {
  readonly #scene: Scene;
  readonly #camera: PerspectiveCamera;
  readonly #cloudShadow: (position: Node<'vec3'>) => Node<'float'>;
  readonly #color = uniform(new Vector3()).setGroup(renderGroup);
  readonly #direction = new Vector3(0, 1, 0);
  #light: DirectionalLight | null = null;
  #shadow: SunShadow | null = null;

  constructor(scene: Scene, camera: PerspectiveCamera, cloudShadow: (position: Node<'vec3'>) => Node<'float'>) {
    this.#scene = scene;
    this.#camera = camera;
    this.#cloudShadow = cloudShadow;
  }

  /** Builds the light for a quality level; the old one goes, and materials notice by themselves. */
  configure(quality: QualityPreset, shadows: boolean): void {
    this.dispose();
    const light = new DirectionalLight('#ffffff', 1);
    light.name = 'sun';
    // Clouds dim the light where they stand in front of the sun, also for things without shadows.
    (light as DirectionalLight & { colorNode?: Node }).colorNode = this.#color.mul(this.#cloudShadow(positionWorld as Node<'vec3'>)) as unknown as Node;
    if (shadows && quality.shadowCascades > 0) {
      light.castShadow = true;
      this.#shadow = new SunShadow(light, this.#camera, quality);
      (light.shadow as typeof light.shadow & { shadowNode: Node | null }).shadowNode = this.#shadow;
    }
    this.#light = light;
    this.#scene.add(light, light.target);
    this.#place();
  }

  set(direction: Vector3, irradiance: Vector3): void {
    this.#direction.copy(direction);
    this.#color.value.copy(irradiance);
    this.#place();
  }

  invalidate(): void {
    this.#shadow?.invalidate();
  }

  #place(): void {
    const light = this.#light;
    if (!light) return;
    // Close to the camera: at 40 km from the origin a far light would lose precision.
    light.target.position.copy(this.#camera.position);
    light.position.copy(this.#camera.position).addScaledVector(this.#direction, 1000);
  }

  dispose(): void {
    if (!this.#light) return;
    this.#light.removeFromParent();
    this.#light.target.removeFromParent();
    this.#light.dispose();
    this.#light = this.#shadow = null;
  }
}
