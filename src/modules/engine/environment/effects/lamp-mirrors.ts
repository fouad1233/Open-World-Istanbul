import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, PlaneGeometry, Vector3, type PerspectiveCamera, type Scene, type SpotLight, type Node } from 'three/webgpu';
import { attribute, exp, floor, fract, mix, positionWorld, smoothstep, uv, varying, vec2 } from 'three/tsl';
import { hash2 } from '@kit/render/noise.ts';
import { mirror } from '@kit/render/mirror.ts';
import type { Air } from '../sky/air.ts';

const MOST = 32;
/** Metres to the bright spot on the ground; frames between two looks for new lamps in the scene. */
const REACH = 60, LOOK_EVERY = 120;
const LIFT = 0.03;
/** Radiance of the streak for a lamp of one candela at a flat angle. */
const SHINE = 0.04;

export interface Streak {
  /** Shares of the way from the eye to the lamp where the streak begins, is brightest and ends. */
  near: number;
  middle: number;
  far: number;
  /** Metres from the eye to the middle, half the width, and 0..1 how much the ground mirrors at this angle. */
  distance: number;
  width: number;
  mirror: number;
}

/** Where wet ground shows a lamp: `way` metres away, `eye` and `lamp` metres above the ground. Null = nothing to see. */
export function streakOf(way: number, eye: number, lamp: number): Streak | null {
  if (eye < 0.2 || lamp < 0.4 || way < 1) return null;
  const middle = eye / (eye + lamp), distance = way * middle;
  if (distance > REACH) return null;
  const slant = eye / Math.hypot(eye, distance), mirror = 0.03 + 0.97 * (1 - slant) ** 5;
  // Rough ground stretches the picture of the lamp towards the eye and away from it, hardly to the sides.
  return { near: middle * 0.5, middle, far: middle + (1 - middle) * 0.42, distance, width: 0.14 + distance * 0.035, mirror: mirror * (1 - distance / REACH) };
}

/** Irregular patches, 0..1, one unit wide. Sines would show their weave in a strip this narrow. */
function patches(p: Node<'vec2'>): Node<'float'> {
  const cell = floor(p).toConst(), f = fract(p).toConst(), s = f.mul(f).mul(f.mul(-2).add(3)).toConst(), at = (x: number, y: number): Node<'float'> => hash2(cell.add(vec2(x, y)) as unknown as Node<'vec2'>);
  return mix(mix(at(0, 0), at(1, 0), s.x), mix(at(0, 1), at(1, 1), s.x), s.y) as unknown as Node<'float'>;
}

/** Long reflections of the burning lamps on wet streets: flat strips on the ground, one draw call, only at night in the wet. */
export class LampMirrors {
  readonly mesh: InstancedMesh;
  readonly #scene: Scene;
  readonly #tint = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage);
  readonly #at = new Matrix4();
  readonly #along = new Vector3();
  readonly #side = new Vector3();
  readonly #up = new Vector3();
  #lamps: SpotLight[] = [];
  #wait = 0;

  constructor(scene: Scene, air: Air) {
    this.#scene = scene;
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
    m.name = 'lamps on wet ground';
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = -3;
    const p = uv().sub(0.5).mul(2).toVar(), tint = varying(attribute<'vec3'>('tint', 'vec3'));
    const line = exp(p.x.mul(p.x).mul(-5)).mul(exp(p.y.mul(p.y).mul(-3.2))).mul(smoothstep(1, 0.7, p.y.abs())).mul(smoothstep(1, 0.7, p.x.abs()));
    // Puddles mirror, stones between them only shimmer.
    const at = positionWorld.xz.toConst() as unknown as Node<'vec2'>, puddles = patches(at.div(1.9) as unknown as Node<'vec2'>).mul(0.7).add(patches(at.div(0.55).add(17.3) as unknown as Node<'vec2'>).mul(0.3));
    const water = smoothstep(0.42, 0.6, puddles).mul(0.8).add(0.2);
    m.colorNode = tint.mul(line).mul(water).mul(varying(air.transmittance(positionWorld).a));
    const geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    geometry.setAttribute('tint', this.#tint);
    this.mesh = new InstancedMesh(geometry, m, MOST);
    this.mesh.name = 'lamps on wet ground';
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(wet: number, night: number, camera: PerspectiveCamera, ground: (x: number, z: number) => number): void {
    // The mirror image of the street has the lanterns in it; the strips only fill slopes and what is too small for it.
    const { mesh } = this, strength = Math.max(0, wet - 0.25) * night * (1 - 0.75 * mirror.ground.value);
    mesh.visible = strength > 0.02;
    if (!mesh.visible) return void (this.#wait = 0);
    if (this.#wait-- <= 0) {
      this.#wait = LOOK_EVERY;
      this.#lamps = this.#scene.children.filter((o): o is SpotLight => (o as SpotLight).isSpotLight);
    }
    const eye = camera.position, along = this.#along, side = this.#side;
    let n = 0;
    for (const { visible, intensity, position: p, color } of this.#lamps) {
      if (!visible || intensity <= 0 || n >= MOST) continue;
      const x = p.x - eye.x, z = p.z - eye.z, floor = ground(p.x, p.z), s = streakOf(Math.hypot(x, z), eye.y - floor, p.y - floor);
      if (!s) continue;
      const x0 = eye.x + x * s.near, z0 = eye.z + z * s.near, x1 = eye.x + x * s.far, z1 = eye.z + z * s.far, y0 = ground(x0, z0), y1 = ground(x1, z1);
      // A step or a quay between both ends: a strip in the air would be worse than none.
      if (Math.abs(y1 - y0) > 0.15 * Math.hypot(x1 - x0, z1 - z0)) continue;
      along.set(x0 - x1, y0 - y1, z0 - z1).multiplyScalar(0.5);
      side.set(along.z, 0, -along.x).setLength(s.width);
      this.#at.makeBasis(side, this.#up.set(0, 1, 0), along).setPosition((x0 + x1) / 2, (y0 + y1) / 2 + LIFT, (z0 + z1) / 2).toArray(mesh.instanceMatrix.array, n * 16);
      // Headlights would burn a hole into the street.
      const light = Math.min(0.45, intensity * s.mirror * strength * SHINE);
      this.#tint.setXYZ(n++, color.r * light, color.g * light, color.b * light);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = this.#tint.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
  }
}
