import { BackSide, BoxGeometry, CubeCamera, CubeRenderTarget, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, Node as BaseNode, NodeMaterial, RGBAFormat, Vector3, Vector4, type Node, type NodeBuilder, type PerspectiveCamera, type Scene, type Texture, type WebGPURenderer } from 'three/webgpu';
import { atan, cubeTexture, exp, float, Fn, If, int, mix, normalize, normalWorldGeometry, positionGeometry, positionWorld, renderGroup, smoothstep, texture3D, uniform, uniformArray, varying, vec3, vec4 } from 'three/tsl';
import type { Point3, WorldService } from '@contracts';
import { inMirror, mirror as wetMirror, mirrored } from '@kit/render/mirror.ts';
import { fadeOut, type Air } from '../sky/air.ts';
import type { Dome } from '../sky/dome.ts';
import type { Clouds } from '../sky/clouds.ts';
import { DIRECTIONS, StreetWalls } from './street-walls.ts';
import type { Harmonics } from './harmonics.ts';

const SIZE = 128;
/** Real seconds between two pictures of the surroundings; each picture takes six frames. */
const PERIOD = 4;
/** Metres: a street that lies this far above or below the mirrored plane shows a third of the picture. */
const OFF_PLANE = 0.3;

/**
 * Light and mirror image of the sky for all materials (`scene.environmentNode`). Matt light comes from nine
 * colours in seven uniforms and is always up to date; shiny surfaces read a small cube map with sky, clouds and the houses around the camera,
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
  /** x = sine of the angle up to the roofs, y = how light the wall is. */
  readonly #walls = uniformArray(Array.from({ length: DIRECTIONS }, () => new Vector4(0, 1, 0, 0)), 'vec4');
  #street: StreetWalls | undefined;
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
      // The houses that really stand around the camera, their roofs a little jagged.
      const around = atan(d.x, d.z).div(Math.PI * 2).add(1).mul(DIRECTIONS).toConst(), bin = around.add(0.5).floor().toConst(), beside = around.sub(bin).toConst();
      const house = (n: Node<'float'>): Node<'vec4'> => (this.#walls as unknown as { element(i: unknown): Node<'vec4'> }).element(int(n).mod(DIRECTIONS));
      const here = house(bin as unknown as Node<'float'>).toConst(), next = house(bin.add(beside.sign()) as unknown as Node<'float'>).toConst();
      const share = smoothstep(0.3, 0.5, beside.abs()).mul(0.5), blocks = texture3D(clouds.noise, vec3(around.mul(9 / DIRECTIONS).mul(32).floor().div(32), float(0.2), float(0.6))).level(float(0)).a;
      const roofs = mix(here.x, next.x, share).mul(blocks.mul(0.16).add(0.92)).max(0.015).toConst(), tone = mix(here.y, next.y, share);
      // Low in a deep street less light arrives.
      const wall = mix(this.ground.mul(1.25).mul(tone).mul(mix(1, smoothstep(-0.1, 1, d.y).mul(0.6).add(0.4), smoothstep(0.2, 0.7, roofs))).add(this.city), sky, 0.12);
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

  render(renderer: WebGPURenderer, dt: number, all: boolean, eye?: Point3, world?: WorldService): void {
    this.#wait -= dt;
    if (all) this.#face = 0;
    else if (this.#face > 5 && this.#wait <= 0) this.#face = 0;
    if (this.#face > 5) {
      this.#tint.value.set(this.#now[0]! / this.#taken[0]!, this.#now[1]! / this.#taken[1]!, this.#now[2]! / this.#taken[2]!).clampScalar(0.2, 5);
      return;
    }
    this.#wait = PERIOD;
    if (this.#face === 0 && eye && world) this.#lookAround(eye, world);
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

  /** Before a new picture. 48 directions, some hundred houses: well under a millisecond every four seconds. */
  #lookAround({ x, y, z }: Point3, world: WorldService): void {
    const street = (this.#street ??= new StreetWalls(world.far.buildings, world.pack.tileSize)), array = (this.#walls as unknown as { array: Vector4[] }).array;
    street.look(x, y, z);
    array.forEach((a, i) => a.set(street.values[i * 2]!, street.values[i * 2 + 1]!, 0, 0));
  }

  dispose(): void {
    this.#target.dispose();
    this.#mesh.geometry.dispose();
    (this.#mesh.material as NodeMaterial).dispose();
  }
}

/** The mirror image of a wet street in place of the invented one. */
const wetGround = (sky: Node<'vec3'>, direction: Node<'vec3'>, roughness: Node<'float'>): Node<'vec3'> => Fn(() => {
  const seen = vec3(sky).toVar();
  // Wet ground shows the street that is really there. The rougher and the farther from the plane of the picture, the less.
  If(wetMirror.ground.greaterThan(0.002), () => {
    const off = positionWorld.dot(wetMirror.plane.xyz).sub(wetMirror.plane.w).div(OFF_PLANE), share = exp(off.mul(off).negate()).mul(smoothstep(0.9, 0.97, normalWorldGeometry.y)).mul(smoothstep(0.62, 0.2, roughness)).mul(wetMirror.ground).toConst();
    If(share.greaterThan(0.01), () => {
      const at = positionWorld as unknown as Node<'vec3'>, there = mirrored(at, direction, roughness.mul(roughness).mul(0.6) as unknown as Node<'float'>, 'ground').toConst(), known = share.mul(inMirror(at));
      seen.assign(seen.mul(there.a.mul(known).oneMinus()).add(there.rgb.mul(known)));
    });
  });
  return seen;
})() as unknown as Node<'vec3'>;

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
    // three asks for the light of a matt surface with the constant 1.
    if ((roughness as { isConstNode?: boolean }).isConstNode) return this.#matt(direction) as unknown as Node;
    // Smooth surfaces need the cube only, rough ones the nine colours only.
    const sky = Fn(() => {
      const way = vec3(direction).toConst() as unknown as Node<'vec3'>, matt = smoothstep(0.45, 0.95, roughness).toConst(), out = vec3(0).toVar();
      If(matt.lessThan(1), () => {
        out.assign(cubeTexture(this.target.texture, way).level(roughness.sqrt().mul(Math.log2(SIZE) - 1.5)).rgb.mul(this.tint).add(this.flash.mul(0.7)).mul(matt.oneMinus()));
      });
      If(matt.greaterThan(0), () => void out.addAssign(this.#matt(way).mul(matt)));
      return out;
    })() as unknown as Node<'vec3'>;
    return wetGround(sky, direction, roughness) as unknown as Node;
  }

  #matt(n: Node<'vec3'>): Node<'vec3'> {
    const v = (i: number): Node<'vec4'> => this.coefficients.element(i), a = vec4(n, 1).toConst(), b = vec4(n.x.mul(n.y), n.y.mul(n.z), n.x.mul(n.z), n.z.mul(n.z)).toConst();
    const three = (i: number, w: Node<'vec4'>): Node<'vec3'> => vec3(v(i).dot(w), v(i + 1).dot(w), v(i + 2).dot(w)) as Node<'vec3'>;
    // A lightning flash comes from the whole sky.
    const flash = this.flash.mul(n.y.mul(0.35).add(0.65));
    return three(0, a as unknown as Node<'vec4'>).add(three(3, b as unknown as Node<'vec4'>)).add(v(6).xyz.mul(n.x.mul(n.x).sub(n.y.mul(n.y)))).max(0).add(flash) as unknown as Node<'vec3'>;
  }
}
