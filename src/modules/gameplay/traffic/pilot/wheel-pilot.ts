import type { CarPhysics, EntityService, Vehicle } from '@contracts';
import { angleDelta, clamp } from '@core';
import type { Line } from './line.ts';

/** Seconds without moving before it tries backwards, and how long it does. */
const STUCK = 1.3, BACKWARDS = 1.5;
const goal = { x: 0, y: 0, z: 0 }, bend = { x: 0, y: 0, z: 0 }, eye = { x: 0, y: 0, z: 0 };

export interface Drive {
  /** m/s the driver would like. */
  speed: number;
  /** 0 = gentle, 1 = at the limit of the tyres. */
  nerve: number;
  /** Runs into this one on purpose. */
  target?: Vehicle | null;
}

/** Hands and feet: steers a vehicle with real physics along a line, round obstacles, and gets it free again. */
export class WheelPilot {
  readonly vehicle: Vehicle;
  /** Seconds in which it could not get anywhere. */
  stuck = 0;
  readonly #wheelbase: number;
  readonly #lock: number;
  readonly #grip: number;
  #still = 0;
  #back = 0;
  #side = 0;
  #look = 0;

  constructor(vehicle: Vehicle) {
    this.vehicle = vehicle;
    const physics = vehicle.def.physics as CarPhysics, z = vehicle.def.wheels.map((w) => w.position[2]);
    this.#wheelbase = z.length ? Math.max(...z) - Math.min(...z) || vehicle.def.dimensions.length * 0.6 : vehicle.def.dimensions.length * 0.6;
    this.#lock = ((physics.maxSteerDeg ?? 35) * Math.PI) / 180;
    this.#grip = physics.grip ?? 0.9;
  }

  step(dt: number, line: Line, { speed: wish, nerve, target }: Drive, entities: EntityService): void {
    const { vehicle: v } = this, { controls: c } = v, { x, z } = v.position, speed = v.speed;
    line.advance(x, z);
    v.engineOn = true;
    // A car that stood still for a moment fell asleep.
    if (v.mode === 'parked') v.mode = 'dynamic';
    if (this.#back > 0) {
      this.#back -= dt;
      c.throttle = -0.8;
      c.brake = c.handbrake = 0;
      return;
    }
    const far = clamp(4 + Math.abs(speed) * (0.45 - nerve * 0.12), 4, 26), known = line.ahead(x, z, far, goal);
    if ((this.#look -= dt) <= 0) {
      this.#look = 0.12;
      this.#side = this.#avoid(entities, target ?? null, 7 + Math.abs(speed) * 1.1);
    }
    const aim = Math.atan2(-(goal.x - x), -(goal.z - z)), off = clamp(angleDelta(v.yaw, aim), -2.6, 2.6) - this.#side;
    // Pure pursuit; steer + is right, a positive angle is left.
    const turn = Math.atan((2 * this.#wheelbase * Math.sin(clamp(off, -1.57, 1.57))) / Math.max(far, 3));
    c.steer = clamp((-turn * 1.15) / this.#lock, -1, 1);

    // The sharpest bend between here and a braking distance ahead.
    let pace = wish;
    const brake = 3.5 + this.#grip * 4 * nerve;
    let [ax, az, bx, bz] = [x, z, goal.x, goal.z];
    for (let d = far * 1.6; d < 24 + (speed * speed) / (brake * 1.6); d += Math.max(6, far * 0.8)) {
      const have = line.ahead(x, z, d, bend), angle = Math.abs(angleDelta(Math.atan2(bx - ax, bz - az), Math.atan2(bend.x - bx, bend.z - bz))), len = Math.hypot(bend.x - bx, bend.z - bz);
      if (have < d - 0.5) break;
      if (angle > 0.04 && len > 0.5) {
        const allowed = Math.sqrt((this.#grip * 9.81 * (0.35 + nerve * 0.5) * len) / angle);
        pace = Math.min(pace, Math.sqrt(allowed * allowed + 2 * brake * Math.max(0, d - far * 1.6)));
      }
      [ax, az, bx, bz] = [bx, bz, bend.x, bend.z];
    }
    if (Math.abs(off) > 0.7) pace = Math.min(pace, 7 + nerve * 4);
    if (!target && known < far) pace = Math.min(pace, Math.sqrt(2 * 3 * Math.max(0, known - 1)));
    const error = pace - speed;
    c.throttle = error > 0 ? clamp(error * 0.5 + 0.15, 0, 1) : 0;
    c.brake = error < -0.8 ? clamp(-error * 0.22, 0, 1) : 0;
    c.handbrake = Math.abs(off) > 1.1 && speed > 9 && nerve > 0.7 ? 1 : 0;
    if (pace < 0.4) {
      c.throttle = 0;
      c.brake = 1;
    }
    this.#still = Math.abs(speed) < 0.6 && pace > 1 ? this.#still + dt : 0;
    this.stuck = Math.abs(speed) < 1 && pace > 1 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
    if (this.#still > STUCK) {
      this.#still = 0;
      this.#back = BACKWARDS;
      c.steer = -Math.sign(c.steer || 1);
    }
  }

  /** Radians to turn away from what stands ahead: positive = to the right of the line. */
  #avoid(entities: EntityService, target: Vehicle | null, reach: number): number {
    const { vehicle: v } = this, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), { x, y, z } = v.position, half = v.def.dimensions.width / 2;
    eye.x = x + (fx * reach) / 2;
    eye.y = y;
    eye.z = z + (fz * reach) / 2;
    let turn = 0;
    for (const e of entities.near(eye, reach / 2 + 3)) {
      if (e === v || e === target || e.kind === 'prop' || Math.abs(e.position.y - y) > 3 || v.driver === e || (e.kind === 'npc' && e.tags.has('driver')) || (e as { vehicle?: Vehicle | null }).vehicle) continue;
      const dx = e.position.x - x, dz = e.position.z - z, ahead = dx * fx + dz * fz, side = -dx * fz + dz * fx, room = half + (e.kind === 'vehicle' ? 1.2 : e.radius) + 0.5;
      if (ahead < 1 || ahead > reach || Math.abs(side) > room) continue;
      const closing = 1 - ahead / reach, away = side > 0 ? -1 : 1;
      turn += away * (room - Math.abs(side)) * closing * 0.35;
    }
    return clamp(turn, -0.6, 0.6);
  }

  /** Stands on the brake. */
  hold(): void {
    Object.assign(this.vehicle.controls, { throttle: 0, brake: 1, steer: 0, handbrake: 0 });
  }
}
