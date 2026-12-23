import type { PlanePhysics, Point3 } from '@contracts';
import { clamp, lerp, smoothstep } from '@core/math/index.ts';

const GRAVITY = 9.81;
const DEG = Math.PI / 180;
const SEA_LEVEL_AIR = 1.225;

/** kg/m³ at a height in metres. */
export function airDensity(y: number): number {
  return SEA_LEVEL_AIR * Math.exp(-Math.max(0, y) / 9500);
}

/** What one step of flaps adds: lift, drag, stall angle in radians. */
export const FLAPS = [
  { lift: 0, drag: 0, stall: 0 },
  { lift: 0.25, drag: 0.012, stall: -0.5 * DEG },
  { lift: 0.45, drag: 0.035, stall: -1.2 * DEG },
  { lift: 0.62, drag: 0.075, stall: -2 * DEG },
] as const;

/** Drag of extended wheels of a plane that can fold them. */
export const GEAR_DRAG = 0.018;

export interface PlaneSize { length: number; height: number }

/**
 * Coefficients of one plane, worked out backwards from what its definition promises: the wing stalls at the stall speed,
 * the drag eats the whole thrust at the top speed, full aileron rolls with the given rate at cruise.
 */
export class Airframe {
  readonly mass: number;
  readonly area: number;
  readonly span: number;
  readonly length: number;
  readonly jet: boolean;
  /** m/s */
  readonly topSpeed: number;
  readonly cruise: number;
  readonly stallSpeed: number;
  /** Lift per radian, lift at zero angle, greatest lift, angle of the stall. */
  readonly slope: number;
  readonly lift0 = 0.28;
  readonly liftMax: number;
  readonly stallAngle: number;
  readonly drag0: number;
  /** Induced drag = this · lift². */
  readonly induced: number;
  readonly inertia: Point3;
  readonly centre: Point3;
  /** Distance of the middle of a half wing from the body, where its lift acts. */
  readonly armX: number;
  /** Pitch and yaw stiffness at cruise, rad/s. */
  readonly pitchTone: number;
  readonly yawTone: number;
  /** Change of lift of one half wing at full aileron. */
  readonly aileron: number;
  /** Newtons at rest. */
  readonly #thrust: number;

  constructor(p: PlanePhysics, size: PlaneSize, jet: boolean) {
    this.mass = p.mass;
    this.area = p.wingArea;
    this.span = p.wingSpan;
    this.length = size.length;
    this.jet = jet;
    this.topSpeed = p.topSpeedKmh / 3.6;
    this.stallSpeed = p.stallSpeedKmh / 3.6;
    this.cruise = Math.max(0.72 * this.topSpeed, 1.5 * this.stallSpeed);
    this.#thrust = p.thrust;

    const weight = p.mass * GRAVITY, aspect = p.wingSpan ** 2 / p.wingArea, q = (v: number) => 0.5 * SEA_LEVEL_AIR * v * v * p.wingArea;
    this.slope = (2 * Math.PI * aspect) / (aspect + 2.4);
    this.liftMax = weight / q(this.stallSpeed);
    this.stallAngle = (this.liftMax - this.lift0) / this.slope;
    this.induced = 1 / (Math.PI * 0.78 * aspect);
    this.drag0 = Math.max(0.008, this.thrust(this.topSpeed, 1, SEA_LEVEL_AIR) / q(this.topSpeed) - this.induced * (weight / q(this.topSpeed)) ** 2);

    const L = size.length, S = p.wingSpan;
    this.inertia = { x: p.mass * (0.17 * L) ** 2, y: p.mass * ((0.13 * S) ** 2 + (0.13 * L) ** 2), z: p.mass * (0.105 * S) ** 2 };
    this.centre = { x: 0, y: size.height * (p.floats ? 0.5 : 0.42), z: 0 };
    this.armX = 0.21 * S;
    this.pitchTone = 4.2 * (11 / S) ** 0.35;
    this.yawTone = 2.6 * (11 / S) ** 0.35;
    this.aileron = (this.slope * p.rollRate * this.armX) / this.cruise;
  }

  /** Newtons at an air speed. A propeller loses pull with speed, a jet hardly. */
  thrust(speed: number, lever: number, density: number): number {
    const v = clamp(speed / this.topSpeed, 0, 1.6), fade = this.jet ? 0.2 * v : 0.56 * v ** 1.15;
    return this.#thrust * lever * Math.max(0, 1 - fade) * (density / SEA_LEVEL_AIR);
  }

  /** Stalled share 0..1 of a wing at an angle of attack. */
  stalled(angle: number, flaps: number): number {
    const limit = this.stallAngle + FLAPS[flaps]!.stall;
    return angle > 0 ? smoothstep(limit, limit + 7 * DEG, angle) : smoothstep(-0.8 * limit, -0.8 * limit - 7 * DEG, angle);
  }

  /** Lift coefficient over the whole circle of angles. `extra` = flaps and aileron. */
  lift(angle: number, extra: number, stalled: number): number {
    return lerp(this.lift0 + extra + this.slope * angle, 1.05 * Math.sin(2 * angle) + 0.35 * extra, stalled);
  }

  drag(angle: number, lift: number, stalled: number): number {
    return this.drag0 + this.induced * lift * lift + stalled * (0.06 + 1.5 * Math.sin(angle) ** 2);
  }

  /** Metres per second in level flight at sea level, with the flaps in this position. */
  stallSpeedAt(flaps: number): number {
    const most = (f: number) => this.lift0 + this.slope * (this.stallAngle + FLAPS[f]!.stall) + FLAPS[f]!.lift;
    return this.stallSpeed * Math.sqrt(most(0) / most(flaps));
  }

  /** Angle of attack that gives a lift coefficient. */
  angleFor(lift: number, flaps: number): number {
    return (lift - this.lift0 - FLAPS[flaps]!.lift) / this.slope;
  }
}
