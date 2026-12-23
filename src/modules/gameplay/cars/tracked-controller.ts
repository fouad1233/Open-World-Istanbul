import { approach } from '@core';
import { CarController } from './car-controller.ts';

/** Bulldozers, snow groomers, tanks: the two tracks run at different speeds, so it turns on the spot. */
export class TrackedController extends CarController {
  protected override balance(dt: number): void {
    const { frame: f, spec: s, vehicle, speed: v } = this;
    const rate = Math.min(1.1, 1.6 / (1 + Math.abs(v) / 6)) * (v < -0.3 ? -1 : 1);
    this.pivot = approach(this.pivot, -vehicle.controls.steer * rate * this.standing, dt * 2.5);
    const inertia = s.physics.mass * s.wheelbase ** 2;
    f.turn(f.up, (this.pivot - f.spinAbout(f.up)) * inertia * 6 * this.standing);
    super.balance(dt);
  }
}
