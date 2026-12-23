import { AdditiveBlending, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NodeMaterial, PlaneGeometry, Vector3, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, exp, floor, Fn, mix, positionGeometry, screenSize, smoothstep, step, varying, vec3, vec4 } from 'three/tsl';
import type { EnvironmentService, TileKey } from '@contracts';
import type { CityStreets } from '@contracts/ext/street-props.ts';
import { parseTileKey } from '@core';
import { globals } from '@kit/render/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';

const CAPACITY = 60_000;
/** All lamps up to here, then fewer and fewer, each for its neighbours as well. */
const FULL = 1300;
/** The street under a lamp is bright up to this distance. */
const POOLS = 1250;
/** Smallest halo in pixels of a picture 1080 high: a lamp far away is a point, not half a point. */
const POINT = 2.7;
const FARTHEST = 14_000;
/** The list is made again after this many metres. */
const STEP = 120;
/** Radiance of a point and of the lit street, tuned by eye against the windows of the houses. */
const BRIGHT = 5, POOL = 0.22;

/** Share of the lamps that is drawn at a distance; the shader makes the others brighter by the same law. */
export const share = (d: number): number => (d < FULL ? 1 : Math.max(0.05, (FULL / d) ** 1.25));

/**
 * The street lamps of the city as points of light with a pool of light below: two draw calls up to the horizon.
 * They fade in where the real lamps of the `lights` service fade out, so near tiles need no special case.
 */
export class CityLights {
  readonly root = new Group();
  readonly #points: Mesh<InstancedBufferGeometry, NodeMaterial>;
  readonly #pools: Mesh<InstancedBufferGeometry, NodeMaterial>;
  readonly #city: CityStreets;
  readonly #tiles: Array<{ x: number; z: number; index: number; distance: number }>;
  readonly #lamps = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
  readonly #at = new Vector3(Infinity, 0, 0);

  constructor(city: CityStreets, environment: EnvironmentService | undefined) {
    this.#city = city;
    this.#tiles = city.tiles.map((key, index) => {
      const { tx, tz } = parseTileKey(key as TileKey);
      return { x: (tx + 0.5) * TILE_SIZE, z: (tz + 0.5) * TILE_SIZE, index, distance: 0 };
    });
    this.#lamps.setUsage(DynamicDrawUsage);
    this.#pools = this.#mesh(pools(environment), 18);
    this.#points = this.#mesh(points(environment), 19);
    this.root.name = 'city lights';
    this.root.visible = false;
    this.root.add(this.#pools, this.#points);
  }

  #mesh(material: NodeMaterial, order: number): Mesh<InstancedBufferGeometry, NodeMaterial> {
    const plane = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('lamp', this.#lamps);
    geometry.instanceCount = 0;
    const mesh = new Mesh(geometry, material);
    mesh.name = material.name;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    return mesh;
  }

  get count(): number {
    return this.#points.geometry.instanceCount;
  }

  update(eye: Vector3): void {
    this.root.visible = globals.night.value > 0.3;
    if (!this.root.visible || eye.distanceToSquared(this.#at) < STEP * STEP) return;
    this.#at.copy(eye);
    const out = this.#lamps.array as Float32Array, { lamps, lampStart } = this.#city;
    for (const t of this.#tiles) t.distance = Math.hypot(t.x - eye.x, t.z - eye.z);
    // The nearest first: they are the ones with a pool, and the farthest are missed least when the list is full.
    this.#tiles.sort((a, b) => a.distance - b.distance);
    let n = 0, near = 0;
    for (const { index, distance } of this.#tiles) {
      if (distance > FARTHEST || n === CAPACITY) break;
      const first = lampStart[index]!, count = Math.min(Math.ceil((lampStart[index + 1]! - first) * share(distance)), CAPACITY - n);
      out.set(lamps.subarray(first * 4, (first + count) * 4), n * 4);
      n += count;
      if (distance < POOLS + TILE_SIZE * 0.7 + STEP) near = n;
    }
    this.#points.geometry.instanceCount = n;
    this.#pools.geometry.instanceCount = near;
    this.#lamps.clearUpdateRanges();
    this.#lamps.addUpdateRange(0, Math.max(1, n) * 4);
    this.#lamps.needsUpdate = true;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const { geometry, material } of [this.#points, this.#pools]) {
      geometry.dispose();
      material.dispose();
    }
  }
}

/** Additive light without fog. `w` of a lamp: 1 = white instead of sodium, plus 2 = strong lamp of a main road, plus 4 for every 10 cm above the ground. */
function light(name: string): { m: NodeMaterial; lamp: Node<'vec4'>; power: Node<'float'>; colour: Node<'vec3'>; on: Node<'float'>; high: Node<'float'> } {
  const m = new NodeMaterial(), lamp = attribute<'vec4'>('lamp', 'vec4'), tens = floor(lamp.w.div(4)), flags = lamp.w.sub(tens.mul(4)), strong = step(1.5, flags), white = flags.sub(strong.mul(2));
  m.name = `street-props / ${name}`;
  m.transparent = true;
  m.blending = AdditiveBlending;
  m.depthWrite = false;
  m.fog = false;
  m.lights = false;
  return { m, lamp, power: strong.mul(0.5).add(1), colour: mix(vec3(1, 0.56, 0.22), vec3(1, 0.82, 0.58), white), on: smoothstep(0.36, 0.5, globals.night), high: tens.div(10) };
}

function points(environment: EnvironmentService | undefined): NodeMaterial {
  const { m, lamp, power, colour, on } = light('city lights'), toEye = cameraPosition.sub(lamp.xyz).toVar(), distance = toEye.length().toVar();
  const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(lamp.xyz.add(toEye.div(distance).mul(0.45)), 1)).toVar();
  const zoom = (cameraProjectionMatrix as unknown as { element(i: number): Node<'vec4'> }).element(1).y;
  const wanted = power.mul(0.8).mul(zoom.mul(screenSize.y).mul(0.5).div(distance)), size = wanted.max(screenSize.y.div(1080).mul(POINT)).toVar();
  // A lamp that stands for others carries part of their light.
  const others = distance.div(FULL).max(1).pow(0.7), far = smoothstep(300, 4000, distance).mul(-0.62).add(1);
  const strength = far.mul(others).mul(power).mul(smoothstep(60, 240, distance)).mul(BRIGHT);
  m.vertexNode = vec4(clip.xy.add(positionGeometry.xy.mul(size).mul(2).div(screenSize).mul(clip.w)), clip.z, clip.w);
  const air = environment?.airTransmittance ? environment.airTransmittance(lamp.xyz) : vec3(1);
  const shine = varying(colour.mul(strength).mul(on).mul(air)), local = varying(positionGeometry.xy);
  m.fragmentNode = Fn(() => {
    const r2 = dot(local, local);
    return vec4(shine.mul(exp(r2.mul(-9)).add(exp(r2.mul(-3.2)).mul(0.2)).mul(smoothstep(0, 0.3, r2.oneMinus()))), 1);
  })();
  return m;
}

/** Only a few dozen lamps are real lights; under the others lies a disc of light. */
function pools(environment: EnvironmentService | undefined): NodeMaterial {
  const { m, lamp, power, colour, on, high } = light('pools of light'), radius = high.mul(1.9);
  const ground = lamp.xyz.sub(vec3(0, high, 0)).add(vec3(positionGeometry.x, 0, positionGeometry.y.negate()).mul(radius)), toEye = cameraPosition.sub(ground).toVar(), distance = toEye.length().toVar();
  // Drawn a few metres nearer to the eye, or half of the flat disc would be buried in a slope.
  const lifted = ground.add(toEye.div(distance).mul(distance.mul(0.03).min(6)));
  m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(lifted, 1));
  const air = environment?.airTransmittance ? environment.airTransmittance(ground) : vec3(1);
  const shine = varying(colour.mul(power).mul(smoothstep(50, 170, distance)).mul(smoothstep(POOLS * 0.6, POOLS, distance).oneMinus()).mul(on).mul(air).mul(POOL)), local = varying(positionGeometry.xy);
  m.fragmentNode = Fn(() => {
    const r2 = dot(local, local).min(1);
    return vec4(shine.mul(r2.mul(6).add(1).pow(-1.5)).mul(r2.oneMinus()), 1);
  })();
  return m;
}
