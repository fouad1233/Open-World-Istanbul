import type { Vehicle } from '@contracts';
import type { RideWatch } from '@contracts/ext/missions.ts';

/** Metres per second squared a passenger does not notice, and what one second of twice as much costs. */
const PLEASANT = 4, COST = 0.05;

/** How a ride feels on the back seat: hard braking, fast bends and bumps into others take comfort away. */
export class Ride implements RideWatch {
  comfort = 1;
  crashes = 0;
  metres = 0;
  seconds = 0;
  readonly #v: Vehicle;
  #speed: number;
  #yaw: number;
  #push = 0;

  constructor(v: Vehicle) {
    this.#v = v;
    this.#speed = v.speed;
    this.#yaw = v.yaw;
  }

  tick(dt: number): void {
    if (dt <= 0) return;
    const { speed, yaw } = this.#v, turn = Math.atan2(Math.sin(yaw - this.#yaw), Math.cos(yaw - this.#yaw));
    // Smoothed over a quarter of a second: single steps of the physics jitter.
    const now = Math.min(20, Math.hypot((speed - this.#speed) / dt, (turn / dt) * speed));
    this.#push += (now - this.#push) * Math.min(1, dt * 4);
    this.#speed = speed;
    this.#yaw = yaw;
    this.seconds += dt;
    this.metres += Math.abs(speed) * dt;
    if (this.#push > PLEASANT) this.comfort = Math.max(0, this.comfort - (this.#push / PLEASANT - 1) * COST * dt);
  }

  /** `change` = metres per second the vehicle lost in the hit. */
  hit(change: number): void {
    if (change < 1.2) return;
    this.crashes++;
    this.comfort = Math.max(0, this.comfort - Math.min(0.4, 0.05 + change * 0.03));
  }
}
