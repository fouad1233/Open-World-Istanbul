import { BackSide, BoxGeometry, CubeCamera, CubeRenderTarget, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, Node as BaseNode, NodeMaterial, RGBAFormat, Vector3, Vector4, type Node, type NodeBuilder, type PerspectiveCamera, type Scene, type Texture, type WebGPURenderer } from 'three/webgpu';
import { atan, cubeTexture, float, Fn, mix, normalize, positionGeometry, positionWorld, renderGroup, smoothstep, texture3D, uniform, uniformArray, varying, vec3, vec4 } from 'three/tsl';
import { fadeOut, type Air } from '../sky/air.ts';
import type { Dome } from '../sky/dome.ts';
import type { Clouds } from '../sky/clouds.ts';
import type { Harmonics } from './harmonics.ts';

const SIZE = 128;
/** Real seconds between two pictures of the surroundings; each picture takes six frames. */
const PERIOD = 4;

/**
 * Light and mirror image of the sky for all materials (`scene.environmentNode`). Matt light comes from nine
 * colours in seven uniforms and is always up to date; shiny surfaces read a small cube map with sky, clouds and an invented skyline,
 * repainted one face per frame. No pre-filtering pass, so there is no hitch.
 */
export class Reflections {
  readonly node: Node;
  readonly #target: CubeRenderTarget;
  readonly #coefficients = uniformArray(Array.from({ length: 7 }, () => new Vector4()), 'vec4').setGroup(renderGroup);
  /** Correction since the last picture, so mirrors brighten smoothly at sunrise. */
  readonly #tint = uniform(new Vector3(1, 1, 1)).setGroup(renderGroup);
  readonly ground = uniform(new Vector3());
  readonly city = uniform(new Vector3());
  readonly #mesh: Mesh;
  readonly #camera: CubeCamera;
  readonly #packed = new Float32Array(28);
  readonly #taken = [1, 1, 1];
  readonly #now = [1, 1, 1];
  #face = 6;
  #wait = 0;

  constructor(dome: Dome, clouds: Clouds, air: Air) {
    this.#target = new CubeRenderTarget(SIZE, { type: HalfFloatType, format: RGBAFormat, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.#target.texture.name = 'environment / reflections';
    const material = new NodeMaterial();
    material.name = 'environment / paint reflections';
    material.side = BackSide;
    material.fog = false;
    material.lights = false;
    material.depthTest = material.depthWrite = false;
    const direction = varying(positionGeometry);
    material.fragmentNode = Fn(() => {
      const d = normalize(direction).toVar();
      const sky = dome.color(vec3(d.x, d.y.max(0.001), d.z), false);
      // Blocks of houses along the horizon: glass and paint need something dark and jagged to mirror.
      const around = atan(d.x, d.z).div(Math.PI * 2);
      const blocks = texture3D(clouds.noise, vec3(around.mul(9).mul(32).floor().div(32), float(0.2), float(0.6))).level(float(0)).a;
      const roofs = blocks.mul(0.16).add(texture3D(clouds.noise, vec3(around.mul(3), float(0.7), float(0.1))).level(float(0)).a.mul(0.1)).sub(0.05).max(0.015);
      const wall = mix(this.ground.mul(1.25).add(this.city), sky, 0.25);
      return vec4(mix(mix(sky, wall, fadeOut(-0.012, 0.012, d.y.sub(roofs))), this.ground, fadeOut(-0.09, 0.01, d.y)), 1);
    })();
    this.#mesh = new Mesh(new BoxGeometry(2, 2, 2), material);
    this.#mesh.frustumCulled = false;
    this.#camera = new CubeCamera(0.1, 10, this.#target);
    this.node = new SkyEnvironmentNode(this.#target, this.#coefficients as unknown as SkyEnvironmentNode['coefficients'], this.#tint, air.flash) as unknown as Node;
  }

  attach(scene: Scene): void {
    scene.environmentNode = this.node as unknown as Scene['environmentNode'];
  }

  /** New light on matt surfaces. */
  setLight(light: Harmonics): void {
    const v = light.values, array = (this.#coefficients as unknown as { array: Vector4[] }).array;
    light.pack(this.#packed);
    array.forEach((a, i) => a.fromArray(this.#packed, i * 4));
    for (let c = 0; c < 3; c++) this.#now[c] = v[c]! + 1e-5;
  }

  render(renderer: WebGPURenderer, dt: number, all: boolean): void {
    this.#wait -= dt;
    if (all) this.#face = 0;
    else if (this.#face > 5 && this.#wait <= 0) this.#face = 0;
    if (this.#face > 5) {
      this.#tint.value.set(this.#now[0]! / this.#taken[0]!, this.#now[1]! / this.#taken[1]!, this.#now[2]! / this.#taken[2]!).clampScalar(0.2, 5);
      return;
    }
    this.#wait = PERIOD;
    if (this.#camera.coordinateSystem !== renderer.coordinateSystem) {
      this.#camera.coordinateSystem = renderer.coordinateSystem;
      this.#camera.updateCoordinateSystem();
    }
    const old = renderer.getRenderTarget(), oldFace = renderer.getActiveCubeFace(), map = this.#target.texture as Texture & { mipmapsAutoUpdate: boolean };
    do {
      map.mipmapsAutoUpdate = this.#face === 5;
      renderer.setRenderTarget(this.#target, this.#face);
      renderer.render(this.#mesh, this.#camera.children[this.#face] as PerspectiveCamera);
      this.#face++;
    } while (all && this.#face < 6);
    renderer.setRenderTarget(old, oldFace);
    if (this.#face > 5) for (let c = 0; c < 3; c++) this.#taken[c] = this.#now[c]!;
  }

  dispose(): void {
    this.#target.dispose();
    this.#mesh.geometry.dispose();
    (this.#mesh.material as NodeMaterial).dispose();
  }
}

interface EnvironmentContext {
  getUV?(node: unknown, builder: NodeBuilder): Node<'vec3'>;
  getTextureLevel?(node: unknown): Node<'float'> & { isConstNode?: boolean };
}

/** Answers three's questions "what comes from this direction, how blurred": see `EnvironmentNode` in three. */
class SkyEnvironmentNode extends BaseNode {
  static get type(): string {
    return 'SkyEnvironmentNode';
  }

  readonly target: CubeRenderTarget;
  readonly coefficients: { element(i: number): Node<'vec4'> };
  readonly tint: Node<'vec3'>;
  readonly flash: Node<'vec3'>;

  constructor(target: CubeRenderTarget, coefficients: SkyEnvironmentNode['coefficients'], tint: unknown, flash: unknown) {
    super('vec3');
    this.target = target;
    this.coefficients = coefficients;
    this.tint = tint as Node<'vec3'>;
    this.flash = flash as Node<'vec3'>;
  }

  override setup(builder: NodeBuilder): Node {
    const context = builder.context as EnvironmentContext;
    const direction = context.getUV?.(this, builder) ?? (normalize(positionWorld) as Node<'vec3'>);
    const roughness = context.getTextureLevel?.(this) ?? (float(0) as Node<'float'>);
    const matt = this.#matt(direction);
    // three asks for the light of a matt surface with the constant 1.
    if ((roughness as { isConstNode?: boolean }).isConstNode) return matt as unknown as Node;
    const lod = roughness.sqrt().mul(Math.log2(SIZE) - 1.5);
    const mirror = cubeTexture(this.target.texture, direction).level(lod).rgb.mul(this.tint);
    return mix(mirror.add(this.flash.mul(0.7)), matt, smoothstep(0.45, 0.95, roughness)) as unknown as Node;
  }

  #matt(n: Node<'vec3'>): Node<'vec3'> {
    const v = (i: number): Node<'vec4'> => this.coefficients.element(i), a = vec4(n, 1).toConst(), b = vec4(n.x.mul(n.y), n.y.mul(n.z), n.x.mul(n.z), n.z.mul(n.z)).toConst();
    const three = (i: number, w: Node<'vec4'>): Node<'vec3'> => vec3(v(i).dot(w), v(i + 1).dot(w), v(i + 2).dot(w)) as Node<'vec3'>;
    // A lightning flash comes from the whole sky.
    const flash = this.flash.mul(n.y.mul(0.35).add(0.65));
    return three(0, a as unknown as Node<'vec4'>).add(three(3, b as unknown as Node<'vec4'>)).add(v(6).xyz.mul(n.x.mul(n.x).sub(n.y.mul(n.y)))).max(0).add(flash) as unknown as Node<'vec3'>;
  }
}
