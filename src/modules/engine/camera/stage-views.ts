import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { InputService, PhysicsService, Vec3, WorldService } from '@contracts';
import { clamp, smoothstep } from '@core';
import { orient, viewDirection, type Pose } from './pose.ts';
import type { Angles, Look, View, ViewContext } from './views.ts';

const UP = new Vector3(0, 1, 0);
const matrix = new Matrix4();
const aim = (from: Vector3, to: Vector3, out: Quaternion): Quaternion => out.setFromRotationMatrix(matrix.lookAt(from, to, UP));

/** Cameras beside the road that watch the vehicle go by, as in a car chase on television. */
export class RoadsideView implements View {
  readonly #spot = new Vector3();
  readonly #target = new Vector3();
  readonly #seen = new Vector3();
  readonly #q = new Quaternion();
  readonly #random: () => number;
  readonly #glide = new Vector3();
  #left = 0;
  #blind = 0;

  constructor(random: () => number) {
    this.#random = random;
  }

  reset(): void {
    this.#left = 0;
  }

  update(v: ViewContext, out: Pose): boolean {
    const { ctx, dt } = v, thing = v.vehicle ?? v.player, p = v.vehicle?.position ?? v.player.character.position, u = thing.velocity;
    const size = v.vehicle?.def.dimensions.length ?? 1.8, physics = ctx.services.tryGet('physics'), world = ctx.services.tryGet('world');
    this.#target.set(p.x, p.y + (v.vehicle?.def.dimensions.height ?? 1.8) * 0.6, p.z);
    this.#left -= dt;
    const d = this.#spot.distanceTo(this.#target), hidden = physics ? !sees(physics, this.#spot, this.#target, thing) : false;
    this.#blind = hidden ? this.#blind + dt : 0;
    const cut = this.#left <= 0 || d > 42 + size * 2.5 || this.#blind > 0.7;
    if (cut && this.#choose(p, u, size, physics, world, thing)) {
      this.#left = 5 + this.#random() * 4;
      this.#blind = 0;
      aim(this.#spot, this.#target, this.#q);
      this.#seen.copy(this.#target);
    }
    this.#seen.lerp(this.#target, 1 - Math.exp(-14 * dt));
    this.#spot.addScaledVector(this.#glide, dt);
    out.position.copy(this.#spot);
    aim(this.#spot, this.#seen, out.quaternion);
    // Long lens far away, wide angle as it rushes past.
    const near = this.#spot.distanceTo(this.#target);
    out.fov = clamp((Math.atan((size * 0.9 + 2.2) / near) * 360) / Math.PI, 14, 62);
    return true;
  }

  #choose(p: { x: number; y: number; z: number }, u: { x: number; z: number }, size: number, physics: PhysicsService | undefined, world: WorldService | undefined, thing: ViewContext['player'] | NonNullable<ViewContext['vehicle']>): boolean {
    // Somebody who sits and looks is shown from behind too, with the view in front, by a camera that glides slowly.
    const speed = Math.hypot(u.x, u.z), still = speed < 1.5, yaw = still ? thing.yaw : Math.atan2(-u.x, -u.z), ahead = Math.min(60, 6 + size + speed * 1.6) * (still && this.#random() < 0.6 ? -0.8 : 1);
    this.#glide.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(still ? (this.#random() < 0.5 ? -0.16 : 0.16) : 0);
    for (let i = 0; i < 8; i++) {
      const side = (this.#random() < 0.5 ? -1 : 1) * (3 + size * 0.6 + this.#random() * 5), along = ahead * (1 - i * 0.12);
      const x = p.x - Math.sin(yaw) * along + Math.cos(yaw) * side, z = p.z - Math.cos(yaw) * along - Math.sin(yaw) * side;
      const ground = Math.max(world?.surfaceHeight(x, z, p.y + 3) ?? p.y, world?.isWater(x, z) ? 0.4 : -Infinity);
      if (world?.isInsideBuilding(x, z)) continue;
      this.#spot.set(x, Math.max(ground, p.y - 12) + 0.5 + this.#random() ** 2 * (4 + size * 0.3), z);
      if (!physics || (physics.overlapSphere(this.#spot, 0.4, ['terrain', 'static', 'tunnel']).length === 0 && sees(physics, this.#spot, this.#target, thing))) return true;
    }
    // Nowhere to stand: a drone above.
    this.#spot.set(p.x + 2, p.y + 8 + size * 0.8, p.z + 6 + size * 0.5);
    return true;
  }
}

function sees(physics: PhysicsService, from: Vector3, to: Vector3, ignore: { id: number } & object): boolean {
  const way = new Vector3().subVectors(to, from), d = way.length();
  return !physics.raycast(from, way, d - 0.5, { layers: ['terrain', 'static', 'tunnel'], ignore: ignore as never });
}

/** Flies through everything; for looking around and for finding mistakes. */
export class FreeView {
  speed = 14;
  readonly position = new Vector3();
  readonly #velocity = new Vector3();
  readonly #wish = new Vector3();
  readonly #front = new Vector3();

  start(from: Pose): void {
    this.position.copy(from.position);
    this.#velocity.set(0, 0, 0);
  }

  update(input: InputService | undefined, angles: Angles, look: Look, fov: number, dt: number, out: Pose): void {
    angles.turn(look, dt);
    if (input) {
      if (input.pressed('zoom-in')) this.speed = Math.min(400, this.speed * 1.35);
      if (input.pressed('zoom-out')) this.speed = Math.max(1, this.speed / 1.35);
      const front = viewDirection(angles.yaw, angles.pitch, this.#front), right = input.axis('move-x'), ahead = input.axis('move-y'), up = (input.down('jump') ? 1 : 0) - (input.down('crouch') ? 1 : 0);
      const fast = this.speed * (input.down('sprint') ? 6 : 1);
      this.#wish.set(front.x * ahead + Math.cos(angles.yaw) * right, front.y * ahead + up, front.z * ahead - Math.sin(angles.yaw) * right).multiplyScalar(fast);
    } else this.#wish.set(0, 0, 0);
    this.#velocity.lerp(this.#wish, 1 - Math.exp(-9 * dt));
    this.position.addScaledVector(this.#velocity, dt);
    out.position.copy(this.position);
    orient(angles.yaw, angles.pitch, 0, out.quaternion);
    out.fov = fov;
  }
}

export interface ShotOptions { from: Vec3; to: Vec3; lookFrom: Vec3; lookTo: Vec3; seconds: number; ease?: boolean }

/** One camera move of a cutscene. */
export class Shot {
  readonly done: Promise<void>;
  readonly #o: ShotOptions;
  readonly #at = new Vector3();
  #resolve!: () => void;
  #time = 0;

  constructor(o: ShotOptions) {
    this.#o = o;
    this.done = new Promise((r) => (this.#resolve = r));
  }

  /** False after the last picture. */
  update(dt: number, fov: number, out: Pose): boolean {
    const o = this.#o;
    this.#time += dt;
    const t = o.seconds > 0 ? Math.min(1, this.#time / o.seconds) : 1, k = o.ease === false ? t : smoothstep(0, 1, t);
    const mix = (a: Vec3, b: Vec3, v: Vector3): Vector3 => v.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    aim(mix(o.from, o.to, out.position), mix(o.lookFrom, o.lookTo, this.#at), out.quaternion);
    out.fov = fov;
    if (t >= 1) this.stop();
    return t < 1;
  }

  stop(): void {
    this.#resolve();
  }
}

export const settleZoom = (zoom: number, input: InputService): number => {
  if (input.pressed('zoom-in')) return Math.max(0.6, zoom / 1.15);
  if (input.pressed('zoom-out')) return Math.min(1.9, zoom * 1.15);
  return zoom;
};

/** Eases the picture from where it was to where it is now; works while both move. */
export class Blend {
  readonly #offset = new Vector3();
  readonly #turn = new Quaternion();
  readonly #none = new Quaternion();
  readonly #q = new Quaternion();
  #fov = 0;
  #left = 0;
  #seconds = 1;

  get active(): boolean {
    return this.#left > 0;
  }

  start(old: Pose, now: Pose, seconds: number): void {
    this.#offset.subVectors(old.position, now.position);
    this.#turn.copy(now.quaternion).invert().multiply(old.quaternion);
    this.#fov = old.fov - now.fov;
    this.#left = this.#seconds = seconds;
  }

  stop(): void {
    this.#left = 0;
  }

  apply(pose: Pose, dt: number): void {
    if (!this.active) return;
    this.#left = Math.max(0, this.#left - dt);
    const k = 1 - smoothstep(0, 1, 1 - this.#left / this.#seconds);
    pose.position.addScaledVector(this.#offset, k);
    pose.quaternion.multiply(this.#q.copy(this.#none).slerp(this.#turn, k));
    pose.fov += this.#fov * k;
  }
}

