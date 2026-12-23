import type { Point3 } from '@contracts';
import { clamp, damp, lerp } from '@core/math/index.ts';
import { airDensity, FLAPS, GEAR_DRAG, type Airframe } from './airframe.ts';
import type { RigidFrame } from './rigid-frame.ts';

const DEG = Math.PI / 180;
/** Full stick asks for this much more than the stall angle: the plane can be stalled on purpose. */
const BEYOND_STALL = 7 * DEG;
const MOST_SLIP = 14 * DEG;

/** Deflections -1..1 in the sense of the stick: nose up, roll right, nose left. */
export interface Surfaces { elevator: number; aileron: number; rudder: number }

/** Speeds and angles of the air around the plane, for control laws and instruments. */
export interface Flow {
  /** Air speed, m/s. */
  speed: number;
  /** Angle of attack and of slip (moving to the right of the nose = positive), radians. */
  angle: number;
  slip: number;
  /** Dynamic pressure as a share of that at cruise. */
  pressure: number;
  density: number;
}

/** Air forces on a plane: two half wings that stall by themselves, tail, fin, body, propeller wash. */
export class PlaneDynamics {
  readonly flow: Flow = { speed: 0, angle: 0, slip: 0, pressure: 0, density: 1.225 };
  readonly surfaces: Surfaces = { elevator: 0, aileron: 0, rudder: 0 };
  readonly frame: Airframe;
  /** 0..3 */
  flaps = 0;
  /** 0..1 of a retractable undercarriage that hangs out. */
  gearOut = 0;
  /** Newtons of the engine. */
  thrust = 0;
  /** Lift left in each half wing and in the tail, 0..1; damage lowers it. */
  readonly health = { left: 1, right: 1, tail: 1 };
  /** Height of the wing over ground or water, metres. */
  clearance = Infinity;
  /** 0..1: share of the wing without flow, and strength of the shaking that announces it. */
  stall = 0;
  buffet = 0;
  #time = 0;
  readonly #air: Point3 = { x: 0, y: 0, z: 0 };
  readonly #spin: Point3 = { x: 0, y: 0, z: 0 };
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };

  constructor(frame: Airframe) {
    this.frame = frame;
  }

  /** Reads the flow; call before the control law. */
  sense(f: RigidFrame, wind: Readonly<Point3>): void {
    const a = this.#air, { flow } = this;
    a.x = f.velocity.x - wind.x;
    a.y = f.velocity.y - wind.y;
    a.z = f.velocity.z - wind.z;
    f.toLocal(a, a);
    f.toLocal(f.spin, this.#spin);
    flow.speed = Math.hypot(a.x, a.y, a.z);
    flow.density = airDensity(f.centre.y);
    flow.angle = flow.speed > 1 ? Math.atan2(-a.y, -a.z) : 0;
    flow.slip = flow.speed > 1 ? Math.atan2(a.x, Math.abs(a.z)) : 0;
    flow.pressure = (flow.density * flow.speed ** 2) / (1.225 * this.frame.cruise ** 2);
  }

  /** How much stronger the rudders are than the flow alone would make them, 1..6. */
  get bite(): number {
    const { frame: k, flow } = this;
    return k.jet ? 1 : 1 + Math.min(5, this.thrust / (0.5 * 1.225 * k.area * k.cruise ** 2 * 1.4) / Math.max(0.01, flow.pressure));
  }

  /** Rates about the body axes, rad/s. */
  get spin(): Readonly<Point3> {
    return this.#spin;
  }

  push(f: RigidFrame, dt: number): void {
    const { frame: k, flow, surfaces: s, health } = this, a = this.#air, w = this.#spin, { inertia: I } = k;
    this.#time += dt;
    const left = this.#wing(f, -1, health.left), right = this.#wing(f, 1, health.right);
    this.stall = (left + right) / 2;
    const margin = flow.angle - (k.stallAngle + FLAPS[this.flaps]!.stall);
    const airborne = clamp((flow.speed - 0.4 * k.stallSpeed) / (0.3 * k.stallSpeed), 0, 1);
    this.buffet = damp(this.buffet, clamp((margin + 2.5 * DEG) / (4 * DEG), 0, 1) * airborne, 10, dt);

    f.pushLocal(0, 0, -this.thrust);
    // Body and gear: drag of the parts that make no lift, and the side of the body in a slip.
    const q = 0.5 * flow.density * flow.speed, side = -q * a.x * k.area * 0.55;
    f.pushLocal(side, 0, 0);
    const gear = q * k.area * GEAR_DRAG * this.gearOut;
    f.pushLocal(-gear * a.x, -gear * a.y, -gear * a.z);

    // Tail: it follows the flow, and its rudders also bite in the wash of the propeller before the plane moves.
    const wash = k.jet ? 0 : this.thrust / (0.5 * 1.225 * k.area * k.cruise ** 2 * 1.4);
    const flowing = Math.min(2.5, flow.pressure) * health.tail, tail = this.bite * flowing, rate = Math.min(1.6, Math.sqrt(flowing + wash * health.tail));
    const stalled = this.stall, limit = k.stallAngle + FLAPS[this.flaps]!.stall, { trim } = this;
    const wanted = s.elevator > 0 ? s.elevator * (limit + BEYOND_STALL - trim) : s.elevator * (0.7 * limit + trim);
    const angle = clamp(flow.angle, -60 * DEG, 60 * DEG), slip = clamp(flow.slip, -60 * DEG, 60 * DEG);
    const p2 = k.pitchTone ** 2, y2 = k.yawTone ** 2;
    let pitch = p2 * ((tail * wanted + flowing * (trim - angle)) * (1 - 0.35 * stalled) - flowing * 0.07 * stalled) - 1.5 * k.pitchTone * rate * w.x;
    const yaw = y2 * (tail * s.rudder * MOST_SLIP - flowing * slip) - 1.8 * k.yawTone * rate * w.y;
    let roll = 1.6 * flow.pressure * slip * (1 - 0.5 * stalled);
    if (this.buffet > 0) {
      const t = this.#time, b = this.buffet * Math.min(1.5, 0.4 + flow.pressure);
      pitch += b * 0.9 * (Math.sin(t * 71) + Math.sin(t * 47.3 + 1));
      roll += b * 1.3 * (Math.sin(t * 58.7) + Math.sin(t * 39.1 + 2));
    }
    f.twist(I.x * pitch, I.y * yaw, I.z * roll);
  }

  /** Angle of attack with the stick in the middle: that of level flight at cruise. */
  get trim(): number {
    const k = this.frame, lift = (k.mass * 9.81) / (0.5 * 1.225 * k.cruise ** 2 * k.area);
    return k.angleFor(lift, 0) - (FLAPS[this.flaps]!.lift * 0.4) / k.slope;
  }

  /** Lift and drag of one half wing at its own speed and angle; returns how far it is stalled. */
  #wing(f: RigidFrame, side: -1 | 1, health: number): number {
    const { frame: k, flow } = this, a = this.#air, w = this.#spin, x = side * k.armX, flap = FLAPS[this.flaps]!;
    const vy = a.y + w.z * x, vz = a.z - w.y * x, speed = Math.hypot(vy, vz);
    if (speed < 0.5) return 0;
    const angle = Math.atan2(-vy, -vz), stalled = k.stalled(angle, this.flaps);
    const aileron = -side * this.surfaces.aileron * k.aileron * (1 - 0.7 * stalled);
    // Close to the ground the vortices of the wing tips cannot turn round: more lift, much less induced drag.
    const h = clamp(this.clearance / k.span, 0.05, 3), near = 1 / (1 + (6 * h) ** 2);
    const cl = k.lift(angle, flap.lift + aileron, stalled) * (1 + 0.09 * near);
    const cd = k.drag(angle, cl * Math.sqrt(1 - 0.75 * near), stalled) + flap.drag;
    const q = 0.25 * flow.density * speed * k.area * health, lift = q * cl, drag = q * cd * lerp(2.2, 1, health);
    // Drag against the movement, lift at right angles to it.
    f.pushLocal(0, -lift * vz - drag * vy, lift * vy - drag * vz, f.point(x, k.centre.y, k.centre.z, this.#at));
    return stalled;
  }
}
