import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NodeMaterial, PlaneGeometry, Vector3, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, exp, float, Fn, mix, positionGeometry, screenSize, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import type { EnvironmentService, TileKey } from '@contracts';
import type { CityStreets } from '@contracts/ext/street-props.ts';
import { globals } from '@kit/render/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';

const CAPACITY = 60_000;
/** All lamps up to here, then fewer and fewer, each for its neighbours as well. */
const FULL = 1300;
const FARTHEST = 14_000;
/** The list is made again after this many metres. */
const STEP = 120;

/** Share of the lamps that is drawn at a distance; the shader makes the others brighter by the same law. */
export const share = (d: number): number => (d < FULL ? 1 : Math.max(0.05, (FULL / d) ** 1.25));

/** Street lamps outside the near tiles as points of light: one draw call up to the horizon. */
export class CityLights {
  readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>;
  readonly #city: CityStreets;
  readonly #tiles: Array<{ key: TileKey; x: number; z: number; index: number }>;
  readonly #lamps = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
  readonly #at = new Vector3(Infinity, 0, 0);
  #dirty = true;

  constructor(city: CityStreets, environment: EnvironmentService | undefined) {
    this.#city = city;
    this.#tiles = city.tiles.map((key, index) => {
      const [tx, tz] = key.split('_').map(Number) as [number, number];
      return { key: key as TileKey, x: (tx + 0.5) * TILE_SIZE, z: (tz + 0.5) * TILE_SIZE, index };
    });
    this.#lamps.setUsage(DynamicDrawUsage);
    const plane = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('lamp', this.#lamps);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, look(environment));
    this.mesh.name = 'city lights';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.mesh.visible = false;
  }

  get count(): number {
    return this.mesh.geometry.instanceCount;
  }

  /** Near tiles have real lamps. */
  touch(): void {
    this.#dirty = true;
  }

  update(eye: Vector3, isNear: (key: TileKey) => boolean): void {
    this.mesh.visible = globals.night.value > 0.3;
    if (!this.mesh.visible || (!this.#dirty && eye.distanceToSquared(this.#at) < STEP * STEP)) return;
    this.#dirty = false;
    this.#at.copy(eye);
    const out = this.#lamps.array as Float32Array, { lamps, lampStart } = this.#city;
    let n = 0;
    for (const t of this.#tiles) {
      const first = lampStart[t.index]!, all = lampStart[t.index + 1]! - first;
      if (!all || isNear(t.key)) continue;
      const d = Math.hypot(t.x - eye.x, t.z - eye.z);
      if (d > FARTHEST) continue;
      const count = Math.min(Math.ceil(all * share(d)), CAPACITY - n);
      out.set(lamps.subarray(first * 4, (first + count) * 4), n * 4);
      n += count;
    }
    this.mesh.geometry.instanceCount = n;
    this.#lamps.clearUpdateRanges();
    this.#lamps.addUpdateRange(0, Math.max(1, n) * 4);
    this.#lamps.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Same halo as the `lights` module, so nobody sees where one hands over to the other. */
function look(environment: EnvironmentService | undefined): NodeMaterial {
  const m = new NodeMaterial();
  m.name = 'street-props / city lights';
  m.transparent = true;
  m.blending = AdditiveBlending;
  m.depthWrite = false;
  m.fog = false;
  m.lights = false;
  const lamp = attribute<'vec4'>('lamp', 'vec4'), toEye = cameraPosition.sub(lamp.xyz).toVar(), distance = toEye.length().toVar();
  const strong = lamp.w.greaterThan(1.5).select(float(1), float(0)), white = lamp.w.sub(strong.mul(2)), power = strong.mul(0.5).add(1);
  const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(lamp.xyz.add(toEye.div(distance).mul(0.45)), 1)).toVar();
  const zoom = (cameraProjectionMatrix as unknown as { element(i: number): Node<'vec4'> }).element(1).y;
  const wanted = power.mul(0.55).mul(zoom.mul(screenSize.y).mul(0.5).div(distance)), size = wanted.max(screenSize.y.div(1080).mul(1.3)).toVar();
  // A lamp that stands for others carries part of their light.
  const others = distance.div(FULL).max(1).pow(0.7);
  const strength = wanted.div(size).pow(0.9).mul(smoothstep(60, 600, distance).mul(-0.6).add(1)).mul(others).mul(power);
  m.vertexNode = vec4(clip.xy.add(positionGeometry.xy.mul(size).mul(2).div(screenSize).mul(clip.w)), clip.z, clip.w);
  const air = environment?.airTransmittance ? environment.airTransmittance(lamp.xyz) : vec3(1);
  const on = smoothstep(0.36, 0.5, globals.night);
  const light = varying(mix(vec3(1, 0.56, 0.22), vec3(1, 0.82, 0.58), white).mul(strength).mul(on).mul(air));
  const local = varying(positionGeometry.xy);
  m.fragmentNode = Fn(() => {
    const r2 = dot(local, local);
    return vec4(light.mul(exp(r2.mul(-14)).mul(2.6).add(exp(r2.mul(-3.6)).mul(0.22)).mul(smoothstep(0, 0.3, r2.oneMinus()))), 1);
  })();
  return m;
}
