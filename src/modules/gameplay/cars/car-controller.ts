import { clamp } from '@core';
import { WheeledController } from './controller.ts';
import { G } from './spec.ts';
import type { Wheel } from './wheel.ts';

/** Four wheels and more: cars, vans, buses, tracks. */
export class CarController extends WheeledController {
  protected lever(wheel: Wheel): number {
    // Part of the way up to the centre of mass: the body still leans in corners but tall vans do not fall over.
    return Math.max(0, this.spec.physics.centreOfMass[1] - (wheel.spec.def.position[1] - wheel.spec.def.radius)) * 0.3;
  }

  protected balance(dt: number): void {
    const { frame: f, spec: s, vehicle, speed: v, standing } = this, { up } = f, inertia = s.physics.mass;
    const turn = f.spinAbout(up);
    if (standing > 0) {
      if (v > 4) this.#stability(v, turn);
      return;
    }
    if (this.airborne < 0.15) return;
    // In the air: calm tumbling, and the driver can tilt the car a little to land on its wheels.
    const c = vehicle.controls, driven = vehicle.driver !== null, pitch = f.spinAbout(f.right), roll = f.spinAbout(f.back);
    const level = up.y > 0.2 ? 1 : 0;
    f.turn(f.right, inertia * (-1.2 * pitch + level * 2 * f.back.y + (driven ? (c.brake - c.throttle) * 0.9 : 0)));
    f.turn(f.back, inertia * (-0.7 * roll - level * 1.2 * f.right.y - (driven ? c.steer * 1.3 : 0)) * 0.5);
  }

  /** Turns the car towards the circle its front wheels ask for; the weaker the more the car likes to drift. */
  #stability(v: number, turn: number): void {
    const { spec: s, frame: f, loose, drift } = this, p = s.physics, most = (this.grip * G) / v;
    const want = clamp((-v * Math.tan(this.steering.wish)) / s.wheelbase, -most, most);
    let help = (1 - 0.75 * p.drift) * (1 - 0.92 * loose), limit = 0.22;
    // Who steers into the slide, with the handbrake released, is meant to catch it.
    const counter = this.pedals.handbrake > 0.3 ? 0 : clamp(this.vehicle.controls.steer * Math.sign(drift) * 2, 0, 1) * clamp(Math.abs(drift) * 5, 0, 1);
    help = Math.max(help, counter * (0.95 - 0.3 * p.drift));
    limit += 0.2 * counter;
    const lever = p.mass * s.wheelbase;
    f.turn(f.up, clamp((want - turn) * lever * s.wheelbase * 1.1, -lever * G * limit, lever * G * limit) * help * this.standing);
  }
}
