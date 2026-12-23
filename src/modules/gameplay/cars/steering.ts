import { approach, clamp } from '@core';
import { G, type CarSpec } from './spec.ts';
import { PEAK_ANGLE } from './tyre.ts';

/**
 * Turns -1..1 of a key or a stick into the angle of the front wheels, right positive. The end of the stick always means
 * "as tight as the tyres can", at walking pace as well as at 200 km/h, and in a slide the wheels look where the car goes.
 */
export class Steering {
  /** Radians of a wheel in the middle of the axle, right positive. */
  angle = 0;
  /** Without the help against slides: what the driver wants. */
  wish = 0;
  #input = 0;
  readonly #spec: CarSpec;

  constructor(spec: CarSpec) {
    this.#spec = spec;
  }

  reset(): void {
    this.angle = this.wish = this.#input = 0;
  }

  step(dt: number, input: number, speed: number, drift: number, grip: number, assist: number): void {
    const { wheelbase, maxSteer } = this.#spec, v = Math.abs(speed);
    // A key is on or off; the hands need a moment, less to let go than to turn in.
    const back = Math.abs(input) < Math.abs(this.#input) || input * this.#input < 0;
    this.#input = approach(this.#input, clamp(input, -1, 1), dt * (back ? 7 : 5 / (1 + v / 40)));
    const limit = Math.min(maxSteer, Math.atan((wheelbase * grip * G) / Math.max(v * v, 1)) + PEAK_ANGLE * 1.05);
    // Soft around the middle for fine corrections.
    const x = this.#input, curve = x * (0.72 + 0.28 * Math.abs(x));
    this.wish = curve * limit;
    let help = 0;
    if (speed > 3) {
      const into = clamp(drift, -0.9, 0.9), free = Math.sign(into) * Math.max(0, Math.abs(into) - 0.05);
      // Steering into the slide reaches as far as the car points away from its way.
      help = free * assist * clamp((speed - 3) / 5, 0, 1) + (x * into > 0 ? Math.abs(x) * into * 0.5 : 0);
    }
    this.angle = clamp(this.wish + help, -Math.max(maxSteer, 0.6), Math.max(maxSteer, 0.6));
  }

  /** `rotation.y` of one wheel: each wheel rolls on its own circle around the same point. */
  wheelAngle(x: number, z: number): number {
    const { wheelbase, pivotZ } = this.#spec, t = Math.tan(this.angle);
    if (Math.abs(t) < 1e-5) return 0;
    const radius = wheelbase / t, reach = pivotZ - z;
    return -Math.atan(reach / (radius - clamp(x, -Math.abs(radius) * 0.6, Math.abs(radius) * 0.6)));
  }
}
