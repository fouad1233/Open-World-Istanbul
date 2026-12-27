import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector2, type Node } from 'three/webgpu';
import { abs, attribute, cos, exp, float, Fn, max, min, mix, normalize, positionPrevious, sign, sin, smoothstep, uniform, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import type { Point3 } from '@contracts';
import { fade } from './optics.ts';
import { BOW, WakeTrails } from './wake-trails.ts';
import { WaterMaterial, type Disturbance } from './water-material.ts';
import type { WaterShared } from './water-shared.ts';
import { WaveNodes } from './wave-nodes.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const CAPACITY = 2048;
const COLUMNS = 20;
/** Steps along a piece. A piece is up to 6 m long; with its two ends only, the waves of the sea came through its middle as straight bars. */
const ROWS = 4;

/** Half of a Kelvin wake opens with about 19.5 degrees. */
const OPENING = 0.34;

function strip(trails: WakeTrails): InstancedBufferGeometry {
  const across = COLUMNS + 1, positions = new Float32Array(across * (ROWS + 1) * 3), index = new Uint16Array(COLUMNS * ROWS * 6);
  for (let e = 0; e <= ROWS; e++) for (let i = 0; i < across; i++) positions.set([(i / COLUMNS) * 2 - 1, 0, e / ROWS], (e * across + i) * 3);
  for (let e = 0; e < ROWS; e++) for (let i = 0; i < COLUMNS; i++) {
    const a = e * across + i, b = a + across;
    index.set([a, a + 1, b, b, a + 1, b + 1], (e * COLUMNS + i) * 6);
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setIndex(new BufferAttribute(index, 1));
  for (const name of ['ends', 'sides', 'times', 'shapes'] as const) {
    const a = new InstancedBufferAttribute(trails[name], 4);
    a.setUsage(DynamicDrawUsage);
    g.setAttribute(name, a);
  }
  g.instanceCount = 0;
  return g;
}

/** All wakes in one draw call: ribbons that repeat the shading of the sea with foam and bow waves added. */
export class Wakes {
  readonly mesh: Mesh<InstancedBufferGeometry, WaterMaterial>;
  readonly #trails = new WakeTrails(CAPACITY);
  readonly #now = uniform(0);
  readonly #origin = uniform(new Vector2());
  #count = 0;

  constructor(shared: WaterShared) {
    const p = varyingProperty('vec2', 'vWakePosition') as unknown as V2, gains = varyingProperty('vec4', 'vWakeGains') as unknown as V4;
    /** Age, metres to the right of the course, speed, width. */
    const state = varyingProperty('vec4', 'vWakeState') as unknown as V4;
    /** Direction to the right, half width of the ribbon, metres travelled. */
    const frame = varyingProperty('vec4', 'vWakeFrame') as unknown as V4;

    const position = Fn(() => {
      const at = attribute<'vec3'>('position', 'vec3'), ends = attribute<'vec4'>('ends', 'vec4'), sides = attribute<'vec4'>('sides', 'vec4');
      const times = attribute<'vec4'>('times', 'vec4'), shapes = attribute<'vec4'>('shapes', 'vec4');
      const age = this.#now.sub(mix(times.x, times.z, at.z)).toConst() as unknown as F, speed = mix(times.y, times.w, at.z).toConst() as unknown as F;
      const width = mix(shapes.x, shapes.y, at.z).toConst() as unknown as F;
      const life = Wakes.#life(speed, width);
      // Old and unborn pieces shrink to a point.
      const alive = age.lessThan(life).select(1, 0);
      const half = Wakes.#arm(age, speed, width).add(Wakes.#crest(speed, width).mul(2.4)).add(1).toConst();
      const side = normalize(mix(sides.xy, sides.zw, at.z)).toConst();
      const local = mix(ends.xy, ends.zw, at.z).sub(this.#origin).add(side.mul(half).mul(at.x).mul(alive)).toConst() as unknown as V2;
      p.assign(local);
      state.assign(vec4(age, half.mul(at.x) as unknown as F, speed, width));
      frame.assign(vec4(side.x as unknown as F, side.y as unknown as F, half as unknown as F, mix(shapes.z, shapes.w, at.z) as unknown as F));
      const g = WaveNodes.gains(shared.map.seaNode(local).x as unknown as F).toConst() as unknown as V4;
      gains.assign(g);
      const point = vec3(local.x, shared.waves.surface(local, g).x, local.y).toConst();
      // Towards the eye along the line of sight: same pixel, but in front of the sea, whose triangles differ a little.
      const eye = vec3(shared.uniforms.camera.x, shared.uniforms.cameraHeight, shared.uniforms.camera.y).toConst(), away = eye.sub(point).length().max(0.5).toConst();
      const out = mix(point, eye, min(float(0.3).add(away.mul(0.008)).div(away), 0.4)).toConst();
      positionPrevious.assign(out);
      return out;
    })() as unknown as V3;

    this.mesh = new Mesh(strip(this.#trails), new WaterMaterial({ shared, position: () => position, p, gains, disturbance: () => this.#pattern(state, frame) }, { depthWrite: false }));
    this.mesh.name = 'wakes';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -19;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /* The three functions below repeat `wakeLife` and shape the wake; all in metres and seconds. */
  static #life(speed: F, width: F): F {
    return speed.mul(0.9).add(width.mul(1.3)).add(5).clamp(6, 42) as unknown as F;
  }

  /** Distance of the bow wave from the course. */
  static #arm(age: F, speed: F, width: F): F {
    return width.mul(0.42).add(speed.mul(age).mul(OPENING).div(age.mul(0.045).add(1))) as unknown as F;
  }

  /** Length of the bow waves. */
  static #crest(speed: F, width: F): F {
    return width.mul(0.3).add(speed.mul(0.13)).clamp(0.9, 6.5) as unknown as F;
  }

  #pattern(state: V4, frame: V4): Disturbance {
    const age = max(state.x, 0).toConst() as unknown as F, y = state.y as F, speed = state.z as F, width = state.w as F;
    const right = normalize(frame.xy).toConst(), ahead = vec2(right.y, right.x.negate());
    const crest = Wakes.#crest(speed, width).toConst(), arm = Wakes.#arm(age, speed, width).toConst(), life = Wakes.#life(speed, width).toConst();
    const off = abs(y).sub(arm).toConst(), behind = age.mul(speed).toConst();
    const power = smoothstep(1, 7, speed).toConst();

    // Bow waves: short crests in echelon along both arms.
    const envelope = exp(off.div(crest.mul(1.25)).pow(2).negate()).mul(exp(age.div(width.mul(0.55).add(4)).negate())).mul(power).toConst();
    const phase = off.add(behind.mul(0.42)).mul(Math.PI * 2).div(crest).toConst();
    const across = right.mul(sign(y)).mul(0.86).sub(ahead.mul(0.5)).mul(sin(phase)).mul(envelope).mul(0.34);
    // Stern waves between the arms stand still behind the boat.
    const inside = smoothstep(0, crest, off.negate()).mul(exp(age.mul(-0.12))).mul(power);
    const stern = ahead.mul(cos(behind.mul(9.81).div(speed.mul(speed).max(4)))).mul(inside).mul(0.05);

    // Behind the stern the screw leaves a white road that turns smooth and dark.
    const astern = age.sub(width.mul(BOW * 1.8).div(speed.max(1))).toConst(), late = max(astern, 0).toConst();
    const road = abs(y).div(width.mul(0.42).mul(late.mul(0.07).add(1))).toConst();
    const churn = exp(late.div(width.mul(0.6).add(speed.mul(0.2)).add(2)).negate()).mul(smoothstep(-0.6, 0, astern)).toConst();
    const white = fade(0.55, 1.2, road as unknown as F).mul(churn).mul(smoothstep(0.7, 3.5, speed)).mul(1.05);
    const rim = exp(road.sub(0.95).mul(5).pow(2).negate()).mul(churn).mul(0.5);
    const spray = envelope.mul(smoothstep(0.1, 0.9, sin(phase))).mul(exp(age.mul(-0.45))).mul(smoothstep(3, 9, speed));
    const alpha = fade(0.8, 1, abs(y).div(frame.z) as unknown as F).mul(fade(life.mul(0.6) as unknown as F, life as unknown as F, age));
    return {
      slope: across.add(stern) as unknown as V2,
      foam: max(max(white, rim), spray).clamp(0, 1).toConst() as unknown as F,
      calm: fade(0.8, 1.5, road as unknown as F).mul(exp(late.mul(-0.05))).mul(smoothstep(-0.6, 0, astern)) as unknown as F,
      alpha: alpha.toConst() as unknown as F,
    };
  }

  add(id: number, position: Point3, yaw: number, speed: number, width: number): void {
    this.#trails.add(id, position.x, position.z, yaw, speed, width);
  }

  get count(): number {
    return this.#count;
  }

  update(dt: number): void {
    this.#trails.update(dt);
  }

  follow(originX: number, originZ: number): void {
    const { count, end } = this.#trails.used, g = this.mesh.geometry;
    this.#count = count;
    this.#now.value = this.#trails.time;
    this.#origin.value.set(originX, originZ);
    this.mesh.position.set(originX, 0, originZ);
    this.mesh.visible = count > 0;
    g.instanceCount = end;
    const dirty = this.#trails.takeDirty();
    if (!dirty.length) return;
    for (const name of ['ends', 'sides', 'times', 'shapes']) {
      const a = g.getAttribute(name) as InstancedBufferAttribute;
      a.clearUpdateRanges();
      for (const slot of dirty) a.addUpdateRange(slot * 4, 4);
      a.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
