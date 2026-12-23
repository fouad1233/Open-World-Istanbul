import { Euler, Quaternion } from 'three/webgpu';
import type { GameContext, PhysicsService, Vehicle } from '@contracts';
import { approach, clamp } from '@core';

/** Metres per second. */
const LIFT_OFF = 11, GLIDE = 32, FAST = 75, SLOW = 12, CLIMB = 15, SINK = -2.2, DIVE = -14;

/**
 * Flying cars: from walking pace the handbrake pulls the nose up, letting go glides, the brake goes down. The wheel turns with a
 * bank. The body is led by its speed, so nothing here has to know how heavy the car is.
 */
export class Flight {
  readonly #ctx: GameContext;
  readonly #physics: PhysicsService;
  readonly #want = new Quaternion();
  readonly #is = new Quaternion();
  readonly #euler = new Euler(0, 0, 0, 'YXZ');
  vehicle: Vehicle | null = null;
  #speed = 0;
  #climb = 0;
  #bank = 0;
  #yaw = 0;

  constructor(ctx: GameContext, physics: PhysicsService) {
    this.#ctx = ctx;
    this.#physics = physics;
  }

  end(): void {
    const v = this.vehicle;
    this.vehicle = null;
    if (v && this.#ctx.services.tryGet('vehicles')?.all.has(v)) v.body.setGravityScale(1, true);
  }

  step(car: Vehicle, dt: number): void {
    const { controls: c, body } = car, up = c.handbrake > 0.3;
    if (this.vehicle !== car) {
      this.end();
      if (!up || car.speed < LIFT_OFF) return;
      this.vehicle = car;
      this.#speed = car.speed;
      this.#climb = body.linvel().y;
      this.#bank = 0;
      this.#yaw = car.yaw;
      body.setGravityScale(0, true);
    }
    const wish = c.throttle > 0.05 ? GLIDE + (FAST - GLIDE) * c.throttle : c.brake > 0.05 ? SLOW : GLIDE;
    this.#speed = approach(this.#speed, wish, (wish > this.#speed ? 14 : 22) * dt);
    this.#climb = approach(this.#climb, up ? CLIMB : c.brake > 0.05 ? DIVE : SINK, 16 * dt);
    this.#bank = approach(this.#bank, -c.steer * 0.7, 1.8 * dt);
    this.#yaw -= clamp(c.steer, -1, 1) * 1.05 * dt;

    const at = body.translation(), s = Math.sin(this.#yaw), k = Math.cos(this.#yaw), v = body.linvel();
    // Ran into a house: what is left of the speed is what the body really has.
    const real = -v.x * s - v.z * k;
    if (real < this.#speed - 9) this.#speed = Math.max(0, real);
    const below = this.#physics.raycast({ x: at.x, y: at.y + 0.5, z: at.z }, { x: 0, y: -1, z: 0 }, 2, { ignore: body });
    if (!up && this.#climb < 0 && below && below.distance < 0.95) return this.end();
    body.setLinvel({ x: -s * this.#speed, y: this.#climb, z: -k * this.#speed }, true);

    const r = body.rotation();
    this.#want.setFromEuler(this.#euler.set(clamp(this.#climb / Math.max(20, this.#speed), -0.45, 0.45), this.#yaw, this.#bank));
    const q = this.#want.multiply(this.#is.set(r.x, r.y, r.z, r.w).invert()), turn = q.w < 0 ? -14 : 14;
    body.setAngvel({ x: q.x * turn, y: q.y * turn, z: q.z * turn }, true);
  }
}
