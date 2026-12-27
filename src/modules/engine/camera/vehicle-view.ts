import { Quaternion, Vector3 } from 'three/webgpu';
import type { Vehicle } from '@contracts';
import { angleDelta, clamp, damp, dampAngle } from '@core';
import { HUGE } from './boom.ts';
import { isUnderground } from './foot-view.ts';
import { orient, viewDirection, type Pose } from './pose.ts';
import type { View, ViewContext } from './views.ts';

export interface Chase {
  /** Metres behind the middle of the vehicle, height of the point looked at, usual pitch in radians. */
  distance: number;
  height: number;
  pitch: number;
}

/** Metres a second at most that the chase camera moves towards the car. */
const GLIDE = 30;

/** From a bicycle to a ferry: how far away the camera flies. */
export function chaseFor(v: Pick<Vehicle, 'def'>, close: boolean): Chase {
  const { length, height } = v.def.dimensions, air = v.def.kind === 'plane' || v.def.kind === 'helicopter';
  const far = length < 9 ? 2.5 + length * 0.92 : Math.min(72, 2.9 + length * (air ? 1.05 : 0.88));
  const k = close ? 0.72 : 1;
  return { distance: Math.max(3.1, far * k), height: length < 9 ? Math.max(0.95, height * 0.72) + 0.25 : height * 0.8 + 0.4, pitch: air ? -0.14 : length < 9 ? -0.13 : -0.2 };
}

function turnOf(v: Vehicle, out: Quaternion): Quaternion {
  const { x, y, z, w } = v.turn ?? v.model.root.quaternion;
  return out.set(x, y, z, w);
}

/** Behind the vehicle. Swings into its direction of travel, farther away and wider at speed; the mouse always wins. */
export class ChaseView implements View {
  close = false;
  zoom = 1;
  readonly #root = new Vector3();
  readonly #pivot = new Vector3();
  readonly #back = new Vector3();
  readonly #front = new Vector3();
  readonly #side = new Vector3();
  readonly #turn = new Quaternion();
  #vehicle: Vehicle | null = null;
  #yaw = 0;
  #speed = 0;
  #height = 0;
  #roll = 0;
  #slope = 0;
  #lift = 0;

  reset(): void {
    this.#vehicle = null;
  }

  update(v: ViewContext, out: Pose): boolean {
    const { vehicle, angles, boom, dt } = v;
    if (!vehicle) return false;
    const chase = chaseFor(vehicle, this.close), { kind, dimensions } = vehicle.def, air = kind === 'plane' || kind === 'helicopter', p = vehicle.position, u = vehicle.velocity;
    const q = turnOf(vehicle, this.#turn), front = this.#front.set(0, 0, -1).applyQuaternion(q), side = this.#side.set(1, 0, 0).applyQuaternion(q);
    const speed = Math.hypot(u.x, u.z), forwards = u.x * front.x + u.z * front.z;
    if (this.#vehicle !== vehicle) {
      this.#vehicle = vehicle;
      this.#yaw = vehicle.yaw;
      this.#speed = speed;
      this.#height = p.y;
      this.#roll = this.#slope = this.#lift = 0;
    }
    // A view turned by hand stays where it is, seen from the driver.
    angles.yaw += angleDelta(this.#yaw, vehicle.yaw);
    this.#yaw = vehicle.yaw;
    angles.turn(v.look, dt);
    this.#speed = damp(this.#speed, speed, 2.6, dt);
    this.#slope = damp(this.#slope, Math.asin(clamp(front.y, -1, 1)), air ? 3 : 2.2, dt);
    const fast = clamp(this.#speed / 45, 0, 1.6);

    const wait = v.input?.device === 'keyboard' ? 1.5 : 0.7;
    if (angles.idle > wait && (speed > 1.5 || air)) {
      // In a slide the view goes where the car goes, not where it points.
      const course = forwards > 3 ? vehicle.yaw + clamp(angleDelta(vehicle.yaw, Math.atan2(-u.x, -u.z)), -0.9, 0.9) * 0.55 : vehicle.yaw;
      const strength = Math.min(1, (angles.idle - wait) * 1.5) * (1.4 + Math.min(3.2, speed * 0.14));
      angles.yaw = dampAngle(angles.yaw, course, strength, dt);
      angles.pitch = damp(angles.pitch, chase.pitch + this.#slope * (air ? 0.8 : 0.65), strength * 0.7, dt);
    }

    const yaw = angles.yaw + (v.back ? Math.PI : 0), pitch = v.back ? chase.pitch : angles.pitch;
    const back = viewDirection(yaw, pitch, this.#back).negate();
    // Waves and rough roads shake the vehicle, not the view.
    this.#height = Math.abs(this.#height - p.y) > 6 ? p.y : damp(this.#height, p.y, kind === 'boat' ? 2.5 : 14, dt);
    this.#root.set(p.x, p.y + dimensions.height * 0.6, p.z);
    this.#pivot.set(p.x, this.#height + chase.height, p.z);
    boom.around(vehicle, null, isUnderground(v), HUGE, GLIDE);
    boom.pull(this.#root, this.#pivot);
    const reach = boom.solve(this.#pivot, back, chase.distance * this.zoom * (1 + 0.16 * fast), dt);
    out.position.copy(this.#pivot).addScaledVector(back, reach);
    // Somebody queues where the camera is: it rises and looks over them, quickly up and slowly down again.
    const need = isUnderground(v) || air ? 0 : boom.over(this.#pivot, out.position);
    this.#lift = damp(this.#lift, need, need > this.#lift ? 6 : 1.4, dt);
    out.position.y += this.#lift;
    this.#roll = damp(this.#roll, air ? clamp(Math.asin(clamp(side.y, -1, 1)), -0.9, 0.9) * 0.3 : 0, 3, dt);
    orient(yaw, pitch - Math.atan2(this.#lift, reach + 2), this.#roll, out.quaternion);
    out.fov = v.fov + 13 * Math.min(1, fast);
    return true;
  }
}

/** On the bonnet of a car; at the eyes of the driver in everything that has a windscreen in front of nothing. */
export class HoodView implements View {
  readonly hidesPlayer = true;
  readonly #q = new Quaternion();
  readonly #now = new Quaternion();
  readonly #turn = new Quaternion();
  readonly #at = new Vector3();
  readonly #front = new Vector3();
  #vehicle: Vehicle | null = null;
  #yaw = 0;
  #pitch = 0;

  reset(): void {
    this.#vehicle = null;
  }

  update(v: ViewContext, out: Pose): boolean {
    const { vehicle, angles, look, dt } = v;
    if (!vehicle) return false;
    const { kind, dimensions, seats } = vehicle.def, now = turnOf(vehicle, this.#now);
    if (this.#vehicle !== vehicle) {
      this.#vehicle = vehicle;
      this.#q.copy(now);
      this.#yaw = this.#pitch = 0;
    }
    // Takes the edge off the springs without floating.
    this.#q.slerp(now, 1 - Math.exp(-28 * dt));
    this.#yaw = clamp(this.#yaw - look.x, -2.4, 2.4);
    this.#pitch = clamp(this.#pitch + look.y, -0.7, 0.9);
    angles.idle = look.x || look.y ? 0 : angles.idle + dt;
    if (angles.idle > 1.2 && Math.abs(vehicle.speed) > 2) {
      this.#yaw = damp(this.#yaw, 0, 3, dt);
      this.#pitch = damp(this.#pitch, 0, 3, dt);
    }
    const seat = seats.find((s) => s.role === 'driver');
    const bonnet = -dimensions.length * 0.2;
    // Buses and vans have no bonnet: the driver sits in front of where it would be, so their eyes are the camera.
    if (!seat || ((kind === 'car' || kind === 'tracked') && seat.position[2] > bonnet + 0.6)) this.#at.set(0, dimensions.height * 0.78, bonnet);
    else this.#at.set(seat.position[0], seat.position[1] + (seat.pose === 'stand' ? 1.62 : 0.72), seat.position[2] - (kind === 'bike' || kind === 'bicycle' ? 0.25 : 0.12));
    out.position.copy(this.#at).applyQuaternion(now).add(vehicle.position as Vector3);
    out.quaternion.copy(this.#q).multiply(orient(this.#yaw + (v.back ? Math.PI : 0), this.#pitch, 0, this.#turn));
    viewAngles(out.quaternion, this.#front, angles);
    out.fov = v.fov + 6 + 8 * clamp(Math.abs(vehicle.speed) / 45, 0, 1);
    return true;
  }
}

function viewAngles(q: Quaternion, front: Vector3, angles: { yaw: number; pitch: number }): void {
  front.set(0, 0, -1).applyQuaternion(q);
  angles.yaw = Math.atan2(-front.x, -front.z);
  angles.pitch = Math.asin(clamp(front.y, -1, 1));
}
