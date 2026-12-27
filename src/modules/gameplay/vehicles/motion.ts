import type RAPIER from '@dimforge/rapier3d-compat';
import type { Point3, Vec3 } from '@contracts';
import { angleDelta, clamp, damp, lerp } from '@core';
import type { Standing } from '@kit/vehicle/stand.ts';
import { mixTurn, setTurn, yawOf, type Quat } from './quat.ts';

export interface Pose { at: Point3; turn: Quat }

const pose = (): Pose => ({ at: { x: 0, y: 0, z: 0 }, turn: { x: 0, y: 0, z: 0, w: 1 } });

function copy(to: Pose, from: Pose): void {
  Object.assign(to.at, from.at);
  Object.assign(to.turn, from.turn);
}

/** Jumps longer than this (m) are teleports, not driving. */
const TELEPORT = 8;
const G = 9.81;

/** Where a vehicle is drawn: between two physics steps when it is simulated, where its driver put it when it is led by hand. */
export class Motion {
  /** The picture. */
  readonly shown: Pose = pose();
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  yaw = 0;
  /** Radians the front wheels must be turned for the curve it was led through, left positive. */
  steer = 0;
  /** Metres it has rolled since the last frame, forwards positive. */
  rolled = 0;
  readonly #before: Pose = pose();
  readonly #now: Pose = pose();
  /** Placed inside a physics step: the picture lies between two placements. */
  #stepped = false;
  #pitch = 0;
  /** Body roll in a curve, or the lean of a two-wheeler. */
  #roll = 0;
  /** What the ground adds: metres to the given height, right side down. */
  #lift = 0;
  #camber = 0;
  /** Nothing to ease from: the next placement counts at once. */
  #fresh = true;
  /** Nose down under the brakes. */
  #dive = 0;
  #speed = 0;
  /** Axles (z in the model) and half the track, metres. */
  readonly track: { front: number; rear: number; side: number };
  readonly #wheelbase: number;
  /** Radians of roll per m/s² sideways. The wheels lean with the body, so it stays small: more lifts them off the road. Two-wheelers lean into the curve instead. */
  readonly #sway: number;
  readonly #leans: boolean;

  constructor(track: Motion['track'], leans: boolean, height: number) {
    this.track = track;
    this.#wheelbase = Math.max(1, track.rear - track.front);
    this.#leans = leans;
    this.#sway = 0.0015 + 0.0015 * Math.min(height, 3);
  }

  /** From here on, without a path in between. */
  jump(body: RAPIER.RigidBody): void {
    this.capture(body);
    copy(this.#before, this.#now);
    copy(this.shown, this.#now);
    this.yaw = yawOf(this.#now.turn);
    this.#pitch = Math.asin(clamp(2 * (this.#now.turn.w * this.#now.turn.x - this.#now.turn.y * this.#now.turn.z), -1, 1));
    this.#roll = this.#lift = this.#camber = this.steer = this.#speed = this.rolled = 0;
    this.#fresh = true;
  }

  /** After a physics step. */
  capture(body: RAPIER.RigidBody): void {
    copy(this.#before, this.#now);
    body.translation(this.#now.at as RAPIER.Vector);
    body.rotation(this.#now.turn as RAPIER.Quaternion);
    body.linvel(this.velocity as RAPIER.Vector);
    this.#stepped = true;
  }

  /** Once per frame. Returns false when the picture was set by `lead` already. */
  show(alpha: number): boolean {
    if (!this.#stepped) return false;
    const { shown, yaw } = this, a = this.#before.at, b = this.#now.at;
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) > TELEPORT) copy(this.#before, this.#now);
    const [x, z] = [shown.at.x, shown.at.z];
    shown.at.x = lerp(a.x, b.x, alpha);
    shown.at.y = lerp(a.y, b.y, alpha);
    shown.at.z = lerp(a.z, b.z, alpha);
    mixTurn(this.#before.turn, this.#now.turn, alpha, shown.turn);
    this.yaw = yawOf(shown.turn);
    this.#measure(x, z, yaw);
    return true;
  }

  #measure(x: number, z: number, yaw: number): void {
    const dx = this.shown.at.x - x, dz = this.shown.at.z - z, along = -(dx * Math.sin(yaw) + dz * Math.cos(yaw));
    this.rolled = Math.abs(along) < TELEPORT ? along : 0;
  }

  /**
   * Its driver says where it is. Slope, body roll, front wheels follow from the way it moves, so the driver only
   * needs a line on the road. `dt` = seconds since the last call; `stepped` = called inside a physics step.
   * `bed` = how the wheels stand on the ground there: it takes the place of the height and the slope of the line.
   */
  lead(body: RAPIER.RigidBody, to: Vec3, yaw: number, velocity: Vec3 | undefined, dt: number, stepped: boolean, bed: Standing | null = null): void {
    const now = this.#now, dx = to[0] - now.at.x, dy = to[1] + this.#lift - now.at.y, dz = to[2] - now.at.z, far = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > TELEPORT;
    const oldYaw = yawOf(now.turn), nose = -(Math.sin(yaw) * (velocity?.[0] ?? dx / dt) + Math.cos(yaw) * (velocity?.[2] ?? dz / dt));
    const speed = far && !velocity ? 0 : nose, turning = far ? 0 : clamp(angleDelta(oldYaw, yaw) / dt, -2, 2);
    const v = this.velocity;
    v.x = velocity?.[0] ?? (far ? 0 : dx / dt);
    v.y = velocity?.[1] ?? (far ? 0 : dy / dt);
    v.z = velocity?.[2] ?? (far ? 0 : dz / dt);

    const flat = Math.hypot(dx, dz);
    // Kerbs and joints in the road are taken by the springs, within half a metre at any speed.
    const ease = far || this.#fresh ? Infinity : 12 + Math.abs(speed) * 2.5;
    this.#lift = settleTo(this.#lift, bed ? bed.y - to[1] : 0, ease, dt);
    this.#camber = settleTo(this.#camber, bed ? bed.roll : 0, ease, dt);
    if (bed) this.#pitch = settleTo(this.#pitch, bed.pitch, ease, dt);
    else if (!far && flat > 0.005 && Math.abs(speed) > 0.2) {
      const slope = Math.atan2(dy, flat) * Math.sign(speed);
      if (Math.abs(slope) < 0.6) this.#pitch = damp(this.#pitch, slope, Math.min(12, Math.abs(speed) * 0.9), dt);
    }
    const surge = far ? 0 : clamp((speed - this.#speed) / dt, -9, 6), across = -speed * turning;
    this.#speed = speed;
    this.steer = damp(this.steer, Math.abs(speed) > 0.3 ? clamp(Math.atan((this.#wheelbase * turning) / speed), -0.6, 0.6) : this.steer, 8, dt);
    this.#roll = damp(this.#roll, this.#leans ? Math.atan(across / G) : -across * this.#sway, 5, dt);
    this.#dive = damp(this.#dive, surge * 0.0018, 6, dt);

    copy(this.#before, now);
    now.at.x = to[0];
    now.at.y = to[1] + this.#lift;
    now.at.z = to[2];
    setTurn(now.turn, yaw, this.#pitch + this.#dive, this.#camber * (this.#leans ? 0 : 1) + this.#roll);
    this.#fresh = false;
    if (far) copy(this.#before, now);
    body.setNextKinematicTranslation(now.at as RAPIER.Vector);
    body.setNextKinematicRotation(now.turn as RAPIER.Quaternion);
    this.#stepped = stepped;
    if (stepped && !far) return;
    const { shown } = this, x = shown.at.x, z = shown.at.z, was = this.yaw;
    copy(shown, now);
    this.yaw = yaw;
    this.#measure(x, z, was);
  }
}

const settleTo = (from: number, to: number, rate: number, dt: number): number => (rate === Infinity ? to : damp(from, to, rate, dt));
