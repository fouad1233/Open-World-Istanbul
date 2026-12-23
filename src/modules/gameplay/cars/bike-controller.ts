import type { Vehicle } from '@contracts';
import { clamp, damp } from '@core';
import { WheeledController, type Conditions } from './controller.ts';
import { G } from './spec.ts';
import type { Wheel } from './wheel.ts';

/** Radians to the left on the side stand. */
const STAND = 0.16;
/** Beyond this the bike lies on its side. */
const FALLEN = 1.15;

/** Motorcycles, scooters and bicycles: they lean into the corner and the rider keeps them up. */
export class BikeController extends WheeledController {
  /** Lies on the ground until somebody lifts it. */
  fallen = false;
  readonly #maxLean: number;
  readonly #height: number;
  #lean = 0;

  constructor(vehicle: Vehicle, conditions: Conditions) {
    super(vehicle, conditions);
    this.#maxLean = Math.min(this.spec.physics.type === 'bicycle' ? 0.6 : 0.9, Math.atan(this.spec.physics.grip * 1.05));
    this.#height = Math.max(0.3, this.spec.physics.centreOfMass[1]);
  }

  protected lever(): number {
    // At the height of the centre: tyres turn the bike, only the rider leans it.
    return this.#height * Math.max(0.3, this.frame.up.y);
  }

  protected override get assist(): number {
    return 0.75;
  }

  protected override get traction(): number {
    return this.loose > 0.5 ? 0.3 : 1;
  }

  protected override brakeShare(wheel: Wheel): number {
    // Before the rear wheel lifts the front brake gives way.
    if (wheel.spec.def.position[2] > 0) return 1;
    const rear = this.wheels.reduce((n, w) => (w.spec.def.position[2] > 0 ? n + w.load / (w.spec.mass * G) : n), 0);
    return clamp(rear * 4, 0.12, 1);
  }

  override reset(): void {
    super.reset();
    this.fallen = false;
    this.#lean = 0;
  }

  protected balance(dt: number): void {
    const { frame: f, spec: s, vehicle, speed: v, standing } = this, m = s.physics.mass, { up, right, back } = f;
    // Radians to the right; `back` is the axis that turns the other way round.
    const lean = Math.atan2(-right.y, up.y), leaning = -f.spinAbout(back), turn = f.spinAbout(up), driver = vehicle.driver !== null;
    if (driver) this.fallen = false;
    else if (Math.abs(lean) > FALLEN || (Math.abs(v) > 3.5 && standing > 0 && this.airborne === 0)) this.fallen = true;
    const inertia = m * 0.16;
    if (this.fallen) {
      f.turn(back, inertia * 2 * leaning);
      return;
    }
    const h = this.#height;
    if (standing > 0) {
      const wish = driver ? clamp(Math.atan((-v * turn) / G), -this.#maxLean, this.#maxLean) : -STAND;
      this.#lean = damp(this.#lean, wish, 9, dt);
      // Weight that pulls it over, plus a spring to the wanted angle.
      f.turn(back, -(-m * G * h * Math.sin(lean) * standing + inertia * (130 * (this.#lean - lean) - 20 * leaning)));
      if (v > 2) {
        const most = (this.grip * G) / v, slide = Math.sign(this.drift) * Math.max(0, Math.abs(this.drift) - 0.09);
        // The rear wheel does not overtake the front one: the bike turns back into the way it moves.
        const want = clamp((-v * Math.tan(this.steering.wish)) / s.wheelbase, -most, most) - slide * 5;
        f.turn(up, clamp((want - turn) * m * s.wheelbase ** 2 * 3, -m * G * 0.45, m * G * 0.45) * (1 - 0.7 * this.loose) * standing);
      }
    } else {
      this.#lean = damp(this.#lean, 0, 4, dt);
      f.turn(back, -inertia * (40 * (this.#lean - lean) - 12 * leaning));
    }
    // Nose up is positive. A wheelie is fun up to a point; in the air the bike comes down along its flight.
    const pitch = Math.asin(clamp(-back.y, -1, 1)), pitching = f.spinAbout(right), long = m * s.wheelbase ** 2 * 0.4;
    const slope = standing > 0 ? this.#slope() : Math.atan2(f.velocity.y, Math.max(3, Math.abs(v))) * 0.7, over = pitch - slope;
    if (standing === 0) f.turn(right, long * (-14 * over - 5 * pitching + (driver ? (vehicle.controls.brake - vehicle.controls.throttle) * -4 : 0)));
    else if (Math.abs(over) > 0.12) f.turn(right, long * (-60 * (over - Math.sign(over) * 0.12) - 9 * pitching));
  }

  /** Pitch of the road under the wheels. */
  #slope(): number {
    let y = 0;
    const { back } = this.frame;
    for (const w of this.wheels) if (w.grounded) {
      const n = w.normal, down = n.x * back.x + n.z * back.z, flat = Math.hypot(back.x, back.z) || 1;
      y += Math.atan2(down / flat, n.y) * w.spec.share;
    }
    return y / Math.max(this.standing, 0.01);
  }
}
