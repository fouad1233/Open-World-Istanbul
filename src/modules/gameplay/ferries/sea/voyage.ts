import { approach, clamp, smoothstep } from '@core';
import type { Course, SeaPoint } from './course.ts';

/** Metres per second sideways when a ship makes room. */
const DRIFT = 0.8;

/** One ship on its way. `sea/traffic.ts` tells it when to slow down for others. */
export class Voyage {
  readonly name: string;
  readonly length: number;
  readonly beam: number;
  readonly courses: readonly Course[];
  leg: number;
  s = 0;
  v = 0;
  /** Seconds left at the pier, 0 under way. */
  wait = 0;
  /** 0 = stop, 1 = free. */
  ease = 1;
  /** Metres to the right of its course: wanted by the rules of the road, and now. */
  swerve = 0;
  aside = 0;
  /** Metre of the leg where it must stay behind, for example outside of a taken berth. */
  hold = Infinity;
  /** Seconds behind the timetable. */
  late = 0;
  /** The player has it. */
  taken = false;
  readonly at: SeaPoint = { x: 0, z: 0, yaw: 0 };
  readonly velocity = { x: 0, z: 0 };
  #turn = 0;

  constructor(name: string, courses: readonly Course[], size: { l: number; b: number }, leg = 0) {
    this.name = name;
    this.courses = courses;
    this.length = size.l;
    this.beam = size.b;
    this.leg = leg;
    this.courses[leg]!.pose(0, this.at);
  }

  get course(): Course {
    return this.courses[this.leg]!;
  }
  /** Radians per second, + = to the left. */
  get turning(): number {
    return this.#turn;
  }
  get docked(): boolean {
    return this.wait > 0;
  }

  /** Looks along its course; see `Mover.predict`. */
  predict(ease: number, swerve: number, out: SeaPoint[], every: number): void {
    const { course } = this, { gain, brake } = course.habit;
    let { s, v, aside } = this;
    for (const p of out) {
      const plan = course.speed(Math.min(s + (v * every) / 2, course.length)), room = this.hold - s;
      const want = Math.min(plan * ease, room < Infinity ? Math.sqrt(2 * brake * Math.max(0, room - 2)) : Infinity), before = v;
      v = clamp(want, v - brake * 2.4 * every, v + gain * every);
      s = Math.min(course.length, s + ((v + before) / 2) * every);
      aside = approach(aside, swerve, DRIFT * every);
      this.#place(s, aside, p);
    }
  }

  /** Beside the course, but not near the piers. */
  #place(s: number, aside: number, out: SeaPoint): void {
    const { course } = this;
    course.pose(s, out);
    if (Math.abs(aside) < 0.01) return;
    const k = aside * smoothstep(70, 190, Math.min(s, course.length - s)), yaw = out.yaw + (course.sense < 0 ? Math.PI : 0);
    out.x += Math.cos(yaw) * k;
    out.z -= Math.sin(yaw) * k;
  }

  put(leg: number, s: number, v: number, wait: number): void {
    Object.assign(this, { leg, s, v, wait });
    this.course.pose(s, this.at);
  }

  step(dt: number): void {
    if (this.taken) return;
    if (this.wait > 0) {
      const { stay } = this.course.habit, hurry = this.late > 10 && stay - this.wait > stay * 0.35 ? 2 : 1;
      this.wait -= dt * hurry;
      this.late = Math.max(0, this.late - dt * (hurry - 1));
      this.v = this.velocity.x = this.velocity.z = this.#turn = 0;
      if (this.wait > 0) return;
      if (this.ease < 0.9) return void (this.wait = 0.5);
      this.wait = 0;
    }
    const { course } = this, { gain, brake } = course.habit, plan = course.speed(this.s), room = this.hold - this.s;
    let want = plan * this.ease;
    if (room < Infinity) want = Math.min(want, Math.sqrt(2 * brake * Math.max(0, room - 2)));
    // Ships brake harder than they like when they have to.
    this.v = clamp(want, this.v - brake * 2.4 * dt, this.v + gain * dt);
    if (this.v > plan) this.v = plan;
    if (this.s < 1 && this.v < 0.1 && this.ease > 0.5) this.v = 0.1;
    this.late += dt * Math.max(0, 1 - this.v / Math.max(plan, 0.05)) * (this.ease < 0.99 || room < Infinity ? 1 : 0);
    this.s += this.v * dt;
    const { x, z, yaw } = this.at;
    if (this.s >= course.length - 0.04) this.#arrive();
    else {
      this.aside = approach(this.aside, this.swerve, DRIFT * dt * Math.min(1, this.v / 2));
      this.#place(this.s, this.aside, this.at);
    }
    this.velocity.x = (this.at.x - x) / dt;
    this.velocity.z = (this.at.z - z) / dt;
    let turn = this.at.yaw - yaw;
    turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
    this.#turn = turn / dt;
  }

  #arrive(): void {
    this.leg = (this.leg + 1) % this.courses.length;
    this.s = this.v = this.aside = this.swerve = 0;
    this.wait = this.course.habit.stay;
    this.course.pose(0, this.at);
  }
}
