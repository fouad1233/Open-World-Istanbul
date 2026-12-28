import { DirectionalLight, Vector3, type Node, type NodeBuilder, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu';
import { Fn, If, positionWorld, renderGroup, uniform, vec3 } from 'three/tsl';
import type { QualityPreset } from '@contracts';
import { SunShadow } from './cascades.ts';
import { facesSun } from './facing.ts';

/** The one light with shadows: the sun by day, the moon at night. */
export class SunLight {
  readonly #scene: Scene;
  readonly #camera: PerspectiveCamera;
  readonly #renderer: WebGPURenderer;
  readonly #cloudShadow: (position: Node<'vec3'>) => Node<'float'>;
  readonly #color = uniform(new Vector3()).setGroup(renderGroup);
  readonly #toSun = uniform(new Vector3(0, 1, 0)).setGroup(renderGroup);
  readonly #direction = new Vector3(0, 1, 0);
  #light: DirectionalLight | null = null;
  #shadow: SunShadow | null = null;
  /** The switch of the F3 panel; until it is touched the level decides. */
  #soft: boolean | undefined;
  #softByLevel = false;

  constructor(scene: Scene, camera: PerspectiveCamera, renderer: WebGPURenderer, cloudShadow: (position: Node<'vec3'>) => Node<'float'>) {
    this.#scene = scene;
    this.#camera = camera;
    this.#renderer = renderer;
    this.#cloudShadow = cloudShadow;
  }

  /** Builds the light for a quality level; the old one goes, and materials notice by themselves. */
  configure(quality: QualityPreset, shadows: boolean): void {
    this.dispose();
    const light = new DirectionalLight('#ffffff', 1);
    light.name = 'sun';
    // Clouds dim the light where they stand in front of the sun, also for things without shadows.
    (light as DirectionalLight & { colorNode?: Node }).colorNode = Fn((_: unknown, builder: NodeBuilder) => {
      const color = vec3(this.#color).toVar(), faces = facesSun(builder, this.#toSun as unknown as Node<'vec3'>), dim = (): void => void color.mulAssign(this.#cloudShadow(positionWorld as Node<'vec3'>));
      if (faces) If(faces, dim);
      else dim();
      return color;
    })() as unknown as Node;
    if (shadows && quality.shadowCascades > 0) {
      light.castShadow = true;
      this.#shadow = new SunShadow(light, this.#camera, this.#renderer, quality);
      this.#softByLevel = quality.level !== 'low';
      this.#shadow.soft = this.soft;
      (light.shadow as typeof light.shadow & { shadowNode: Node | null }).shadowNode = this.#shadow;
    }
    this.#light = light;
    this.#scene.add(light, light.target);
    this.#place();
  }

  /** The maps of the sun, for light in the air. */
  get shadow(): SunShadow | null {
    return this.#shadow;
  }

  get soft(): boolean {
    return this.#soft ?? this.#softByLevel;
  }

  set soft(on: boolean) {
    this.#soft = on;
    if (this.#shadow) this.#shadow.soft = on;
  }

  set(direction: Vector3, irradiance: Vector3): void {
    this.#direction.copy(direction);
    this.#toSun.value.copy(direction);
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
