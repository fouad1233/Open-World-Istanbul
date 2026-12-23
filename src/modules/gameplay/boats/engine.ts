import type { BoatPhysics } from '@contracts';
import { clamp, damp, lerp, smoothstep } from '@core/math/index.ts';

const AIR = 1.225;
const WIND_DRAG = 0.9;

/**
 * Engine, propeller and resistance of one boat. The three belong together: the resistance is scaled so that the
 * propeller's thrust runs out exactly at the top speed of the definition.
 */
export class Engine {
  /** -1..1, follows the throttle with the inertia of the machine. */
  lever = 0;
  rpm = 0;
  readonly topSpeed: number;
  /** Speed at which the hull climbs onto its own bow wave. */
  readonly humpSpeed: number;
  /** m² that the wind presses on, from ahead and from the side. */
  readonly frontArea: number;
  readonly sideArea: number;
  readonly #p: BoatPhysics;
  readonly #seconds: number;
  readonly #redline: number;
  readonly #resistance: number;
  /** Newtons at rest: a small boat jumps away, a ship takes a minute. */
  readonly #pull: number;
  /** Newtons per m/s: brings a drifting hull to rest. */
  readonly #creep: number;

  constructor(p: BoatPhysics, freeboard: number) {
    this.#p = p;
    this.topSpeed = p.topSpeedKmh / 3.6;
    this.humpSpeed = Math.min(0.75 * Math.sqrt(9.81 * p.length), 0.4 * this.topSpeed);
    this.#seconds = clamp(0.25 * p.mass ** 0.2 - 0.6, 0.25, 6);
    this.#redline = p.mass < 5000 ? 5800 : p.mass < 40000 ? 2600 : 900;
    // Cabins and decks: about as high as the side of the hull again.
    this.frontArea = p.beam * freeboard * 1.6;
    this.sideArea = p.length * freeboard * 1.7;
    this.#pull = p.mass * clamp(5 * (1500 / p.mass) ** 0.55, 0.1, 6);
    this.#creep = (0.15 * p.mass) / p.length;
    this.#resistance = Math.max(this.thrust(this.topSpeed, 1) - windForce(this.frontArea) * this.topSpeed ** 2 - this.#creep * this.topSpeed, 0);
  }

  /** `grip` 0..1: how much of the propeller is in the water. */
  step(throttle: number, running: boolean, grip: number, dt: number): void {
    const wanted = running ? clamp(throttle, -1, 1) : 0;
    this.lever = damp(this.lever, wanted, 1 / this.#seconds, dt);
    if (Math.abs(this.lever) < 1e-4) this.lever = 0;
    // A propeller in the air has nothing to push and races.
    const load = running ? lerp(Math.abs(this.lever) ** 0.6, 1.15 * Math.min(1, Math.abs(this.lever) * 3), 1 - grip) : 0;
    this.rpm = damp(this.rpm, running ? this.#redline * lerp(0.13, 1, load) : 0, 6, dt);
  }

  /** Newtons of the propeller at a speed through the water. */
  thrust(speed: number, lever = this.lever): number {
    const v = lever >= 0 ? Math.max(0, speed) : Math.max(0, -speed);
    const full = (this.#p.power * 1000 * 0.55) / (v + 0.3 * this.topSpeed);
    return Math.min(full, this.#pull) * (lever >= 0 ? lever : lever * 0.45);
  }

  /** Newtons against the movement; the hull has to push over its bow wave before it planes. */
  resistance(speed: number): number {
    const v = Math.abs(speed), q = v / this.topSpeed, { planing } = this.#p;
    const ship = 0.1 * q + 0.4 * q * q + 0.5 * q ** 4;
    const hump = 0.28 * Math.exp(-(((v - this.humpSpeed) / (0.4 * this.humpSpeed)) ** 2)) * smoothstep(0, 0.5 * this.humpSpeed, v);
    // Skimming costs nearly the same at every speed.
    const skimming = 0.65 * (1 - Math.exp(-q / 0.12)) + 0.35 * q * q + hump;
    // A transom dragged backwards is a wall.
    return (this.#resistance * lerp(ship, skimming, planing) + this.#creep * v) * (speed < 0 ? 4 : 1);
  }
}

/** Newtons per (m/s)² of wind on an area. */
export function windForce(area: number): number {
  return 0.5 * AIR * WIND_DRAG * area;
}
