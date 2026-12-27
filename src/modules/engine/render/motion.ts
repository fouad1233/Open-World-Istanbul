import { Quaternion, Vector2, Vector3, Vector4, type Node, type PassNode, type PerspectiveCamera, type TextureNode } from 'three/webgpu';
import { abs, Break, dot, float, Fn, If, int, interleavedGradientNoise, length, Loop, max, screenCoordinate, uniform, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';
import type { Vehicle } from '@contracts';
import '@contracts/ext/player.ts';
import type { MotionBlur as Strength } from '@contracts/ext/render.ts';
import { metresOf } from './small-picture.ts';

/** Metres per second where it starts and where it is full: 50 and 130 km/h. */
const START = 50 / 3.6, FULL = 130 / 3.6;
/** Seconds the shutter is open, whatever the frame rate: a quarter of a sixtieth, and half of one. */
const SHUTTER = { off: 0, light: 1 / 240, strong: 1 / 120 } as const;
/** Longest way as a share of the width of the picture. */
const LONGEST = 0.02;
const READS = 7;
/** Boxes: the own vehicle and those nearby that move. */
export const BOXES = 13;
/** Vec4s per box: three rows into the box, its own way, its place in the picture. */
const ROWS = 5;
/** Metres: further away the way of a vehicle is shorter than a pixel. Metres per second: slower ones count as standing. */
const NEAR = 60, MOVES = 2;
/** A jump of this many m/s between two pictures is a cut. After so many in a row it is the truth. */
const CUT = 40, CUTS = 3;
/** Seconds in which the measured speed follows. */
const CALM = 0.12;

export const shareOf = (speed: number): number => Math.min(1, Math.max(0, (speed - START) / (FULL - START)));

/** Speed of what one rides in, from its places. Teleports, respawns and slow pictures do not show in it. */
export class Travel {
  readonly velocity = new Vector3();
  readonly #last = new Vector3();
  readonly #now = new Vector3();
  #of: unknown;
  #cuts = 0;

  /** `dt` 0 = the game waits, and the speed is kept. */
  update(of: unknown, at: { x: number; y: number; z: number } | undefined, dt: number): Vector3 {
    if (!at || of !== this.#of) {
      this.#of = of;
      this.velocity.set(0, 0, 0);
      if (at) this.#last.set(at.x, at.y, at.z);
      return this.velocity;
    }
    if (dt <= 0) return this.velocity;
    const now = this.#now.set(at.x, at.y, at.z).sub(this.#last).divideScalar(dt);
    this.#last.set(at.x, at.y, at.z);
    if (now.distanceTo(this.velocity) > CUT && ++this.#cuts < CUTS) return this.velocity;
    this.#cuts = 0;
    return this.velocity.lerp(now, 1 - Math.exp(-dt / CALM));
  }
}

/** Half sizes of the space that belongs to a vehicle, with mirrors and with the people on it. Metres. */
export function roomOf({ kind, dimensions: { length: l, width: w, height: h } }: Pick<Vehicle['def'], 'kind' | 'dimensions'>, out: Vector3): Vector3 {
  const open = kind === 'bike' || kind === 'bicycle', boat = kind === 'boat';
  return out.set(open ? Math.max(w / 2, 0.5) + 0.1 : w / 2 + 0.22, (open ? Math.max(h, 1.95) : boat ? h + 1.2 : h + 0.15) / 2, l / 2 + 0.15);
}

const own = new Vector3(), right = new Vector3(), up = new Vector3(), back = new Vector3(), room = new Vector3(), corner = new Vector3();
const turn = new Quaternion(), inView = new Quaternion();

/**
 * Motion blur of travel. A point of the world lay further ahead when the shutter opened, by the way the vehicle has gone since; turning the
 * camera moves nothing. What lies in the box of a vehicle goes with that vehicle, and in the own one it stands still.
 */
export class MotionBlur {
  strength: Strength = 'light';
  /** Switch of the F3 panel. */
  on = true;
  readonly travel = new Travel();
  readonly #camera: PerspectiveCamera;
  /** 0 = the branch is not taken. */
  readonly #running = uniform(0);
  /** Way of the camera while the shutter is open, in the frame of the camera. */
  readonly #way = uniform(new Vector3());
  readonly #lens = uniform(new Vector2(1, 1));
  /** Ways under three quarters of a pixel are not worth a read. */
  readonly #least = uniform(0.001);
  readonly #count = uniform(0);
  readonly #rows = Array.from({ length: BOXES * ROWS }, () => new Vector4());
  readonly #others: (Vehicle | null)[] = Array.from({ length: BOXES - 1 }, () => null);
  readonly #far = new Float64Array(BOXES - 1);

  constructor(camera: PerspectiveCamera) {
    this.#camera = camera;
  }

  get running(): boolean {
    return this.#running.value > 0;
  }

  /** km/h, share, boxes. */
  get state(): string {
    return `${Math.round(this.travel.velocity.length() * 3.6)} km/h, ${this.running ? `${this.#count.value} boxes` : 'off'}`;
  }

  /** After everything has moved, before the picture. `width` = pixels of the scene. */
  update(dt: number, mine: Vehicle | null, all: Iterable<Vehicle>, width: number): void {
    const v = this.travel.update(mine, mine?.position, dt), share = this.on ? shareOf(v.length()) * SHUTTER[this.strength] : 0;
    this.#running.value = share > 0 ? 1 : 0;
    if (!share || !mine) return;
    const { projectionMatrix: { elements: e }, position: eye, quaternion } = this.#camera;
    this.#lens.value.set(1 / e[0]!, 1 / e[5]!);
    this.#least.value = 0.75 / width;
    inView.copy(quaternion).invert();
    this.#way.value.copy(v).multiplyScalar(share).applyQuaternion(inView);
    this.#box(0, mine, own.set(0, 0, 0));
    const found = this.#nearest(mine, all, eye);
    for (let i = 0; i < found; i++) {
      const o = this.#others[i]!;
      facing(o);
      own.set(0, 0, -o.speed * share).applyQuaternion(turn).applyQuaternion(inView);
      // Relative to the camera, which goes its own way.
      this.#box(i + 1, o, own.negate().add(this.#way.value));
      this.#others[i] = null;
    }
    this.#count.value = found + 1;
  }

  #nearest(mine: Vehicle, all: Iterable<Vehicle>, eye: Vector3): number {
    let n = 0;
    for (const o of all) {
      if (o === mine || Math.abs(o.speed) < MOVES) continue;
      const d = Math.hypot(o.position.x - eye.x, o.position.y - eye.y, o.position.z - eye.z) - o.def.dimensions.length / 2;
      if (d > NEAR || (n === BOXES - 1 && d >= this.#far[n - 1]!)) continue;
      let i = n < BOXES - 1 ? n++ : n - 1;
      for (; i > 0 && this.#far[i - 1]! > d; i--) {
        this.#far[i] = this.#far[i - 1]!;
        this.#others[i] = this.#others[i - 1]!;
      }
      this.#far[i] = d;
      this.#others[i] = o;
    }
    return n;
  }

  /** From the frame of the camera into the box, where the vehicle fills -1..1. */
  #box(index: number, vehicle: Vehicle, way: Vector3): void {
    const { position: eye } = this.#camera, at = index * ROWS, half = roomOf(vehicle.def, room);
    facing(vehicle);
    turn.premultiply(inView);
    right.set(1, 0, 0).applyQuaternion(turn);
    up.set(0, 1, 0).applyQuaternion(turn);
    back.set(0, 0, 1).applyQuaternion(turn);
    // The road under the wheels is not part of the vehicle.
    const middle = corner.set(vehicle.position.x - eye.x, vehicle.position.y - eye.y, vehicle.position.z - eye.z).applyQuaternion(inView).addScaledVector(up, half.y + 0.05);
    const { x: mx, y: my, z: mz } = middle, rows = this.#rows;
    rows[at]!.set(right.x, right.y, right.z, -right.dot(middle)).divideScalar(half.x);
    rows[at + 1]!.set(up.x, up.y, up.z, -up.dot(middle)).divideScalar(half.y);
    rows[at + 2]!.set(back.x, back.y, back.z, -back.dot(middle)).divideScalar(half.z);
    rows[at + 3]!.set(way.x, way.y, way.z, 0);
    let [l, t, r, b] = [1, 1, 0, 0];
    for (let i = 0; i < 8; i++) {
      corner.set(mx, my, mz).addScaledVector(right, i & 1 ? half.x : -half.x).addScaledVector(up, i & 2 ? half.y : -half.y).addScaledVector(back, i & 4 ? half.z : -half.z);
      if (corner.z > -0.2) {
        [l, t, r, b] = [0, 0, 1, 1];
        break;
      }
      const u = (corner.x / -corner.z / this.#lens.value.x) * 0.5 + 0.5, w = 0.5 - (corner.y / -corner.z / this.#lens.value.y) * 0.5;
      l = Math.min(l, u);
      r = Math.max(r, u);
      t = Math.min(t, w);
      b = Math.max(b, w);
    }
    // Whoever is at most half a way beside the box may still look into it.
    rows[at + 4]!.set(l - LONGEST / 2, t - LONGEST, r + LONGEST / 2, b + LONGEST);
  }

  /** The light of the scene, drawn out along the way. Before the film curve: a lamp becomes a bright line, not a grey one. */
  blur(source: TextureNode, scenePass: PassNode): Node<'vec4'> {
    const depth = scenePass.getTextureNode('depth') as TextureNode, metres = metresOf(this.#camera), rows = uniformArray(this.#rows, 'vec4');
    const row = (box: Node<'int'>, i: number): Node<'vec4'> => rows.element(box.mul(ROWS).add(i)) as unknown as Node<'vec4'>;
    const lens = this.#lens, far = (at: Node<'vec2'>): Node<'float'> => metres((depth.sample(at) as TextureNode).level(int(0) as never).r as Node<'float'>).min(60000).toConst() as Node<'float'>;
    const place = (at: Node<'vec2'>, z: Node<'float'>): Node<'vec4'> => vec4(at.mul(2).sub(1).mul(vec2(1, -1)).mul(lens).mul(z), z.negate(), 1).toConst() as unknown as Node<'vec4'>;
    const inside = (p: Node<'vec4'>, box: Node<'int'>): Node<'bool'> => {
      const q = abs(vec3(dot(row(box, 0), p), dot(row(box, 1), p), dot(row(box, 2), p))).toConst();
      return max(q.x, max(q.y, q.z)).lessThan(1) as unknown as Node<'bool'>;
    };
    return Fn(() => {
      const here = uv() as Node<'vec2'>, light = source.sample(here).level(float(0) as never).toVar() as unknown as Node<'vec4'> & { assign(v: unknown): void };
      If(this.#running.greaterThan(0), () => {
        const z = far(here), p = place(here, z), way = vec3(this.#way).toVar(), beside = int(-1).toVar();
        Loop({ start: int(0), end: int(this.#count), type: 'int', condition: '<' }, ({ i }: { i: Node<'int'> }) => {
          const r = row(i, 4).toConst();
          If(here.x.greaterThan(r.x).and(here.x.lessThan(r.z)).and(here.y.greaterThan(r.y)).and(here.y.lessThan(r.w)), () => {
            If(inside(p, i), () => {
              way.assign(row(i, 3).xyz);
              beside.assign(-1);
              Break();
            }).Else(() => {
              If(beside.lessThan(0), () => {
                beside.assign(i);
              });
            });
          });
        });
        const before = p.xyz.add(way).toConst();
        const shift = before.xy.div(before.z.negate().max(0.1)).sub(p.xy.div(z)).div(lens).mul(vec2(0.5, -0.5)).toConst();
        const long = length(shift.mul(vec2(1, lens.y.div(lens.x)))).toConst();
        If(long.greaterThan(this.#least), () => {
          const step = shift.mul(float(LONGEST).div(long).min(1)).div(READS).toConst();
          const start = here.add(step.mul(interleavedGradientNoise(screenCoordinate.xy).sub(0.5).mul(0.6).sub((READS - 1) / 2))).toConst();
          const sum = light.rgb.mul(0.5).toVar(), weight = float(0.5).toVar();
          // What stands clearly in front keeps its edge.
          const front = z.mul(0.88).sub(0.25).toConst();
          for (let i = 0; i < READS; i++) {
            const at = start.add(step.mul(i)).toConst() as unknown as Node<'vec2'>, d = far(at), w = d.greaterThan(front).select(1, 0).toVar() as unknown as Node<'float'> & { assign(v: unknown): void };
            If(beside.greaterThanEqual(0), () => {
              If(inside(place(at, d), beside), () => w.assign(0));
            });
            sum.addAssign(source.sample(at).level(float(0) as never).rgb.mul(w));
            weight.addAssign(w);
          }
          light.assign(vec4(sum.div(weight), light.a));
        });
      });
      return light;
    })() as unknown as Node<'vec4'>;
  }
}

/** Where the picture of a vehicle looks to. */
function facing(vehicle: Vehicle): void {
  const q = vehicle.turn;
  if (q) turn.set(q.x, q.y, q.z, q.w);
  else turn.setFromAxisAngle(up.set(0, 1, 0), vehicle.yaw);
}
