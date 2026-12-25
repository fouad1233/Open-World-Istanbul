import type { Vec3 } from '@contracts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import type { Person } from '../../body/person.ts';
import { activityOf, type Activity } from '../activities.ts';
import type { Street } from '../street.ts';
import { RANK, type Task } from '../task.ts';

/** Shows an activity: main pose, now and then another one, now and then a line. Shared by everything that stays in one place. */
export class Performance {
  readonly #a: Activity;
  #left = 0;
  #resting = true;
  #line: number;

  constructor(activity: string, luck: number) {
    this.#a = activityOf(activity);
    this.#line = (this.#a.every ?? 60) * (0.2 + luck);
  }

  begin(p: Person): void {
    if (this.#a.hold !== undefined) p.hold(this.#a.hold);
    this.#left = 0;
  }

  play(p: Person, s: Street, dt: number): void {
    const a = this.#a;
    if ((this.#left -= dt) <= 0) {
      this.#resting = !this.#resting;
      const rest = this.#resting && a.rests ? p.rng.pick(a.rests) : null;
      this.#show(p, rest ?? a);
      this.#left = rest ? rest.seconds * p.rng.range(0.6, 1.4) : p.rng.range(6, 22);
    }
    if (a.says && (this.#line -= dt) <= 0) {
      this.#line = a.every! * p.rng.range(0.6, 1.6);
      const line = p.distance < 28 ? s.line(p, a.says) : null;
      if (line) p.say(line, 3.4);
    }
  }

  #show(p: Person, { pose, clip }: { pose: Activity['pose']; clip?: string }): void {
    p.pose(pose, this.#a.speed === undefined ? undefined : { speed: this.#a.speed });
    if (clip) p.handle.playClip?.(clip);
  }
}

/** Stands (or squats, or telephones) here for a while. */
export class Pause implements Task {
  readonly id = 'pause';
  readonly rank = RANK.habit;
  readonly #show: Performance;
  readonly #at: { x: number; z: number } | null;
  #left: number;

  constructor(activity: string, seconds: number, luck: number, lookAt: { x: number; z: number } | null = null) {
    this.#show = new Performance(activity, luck);
    this.#left = seconds;
    this.#at = lookAt;
  }

  begin(p: Person): void {
    this.#show.begin(p);
    if (this.#at) p.turnTo(this.#at.x, this.#at.z);
  }

  think(p: Person, s: Street, dt: number): boolean {
    if (!p.moving) this.#show.play(p, s, dt);
    return (this.#left -= dt) <= 0;
  }

  end(p: Person): void {
    p.empty();
    p.handle.playClip && p.pose('idle');
  }
}

export interface StationPlace { position: Vec3; yaw: number; /** Exactly there, off the pavement if need be: a chair, a deck, an interior. */ exact?: boolean }

/** The place somebody belongs to: a stall, a fishing place, a chair in an interior. Comes back to it after every disturbance. */
export class Station implements Task {
  readonly id = 'station';
  readonly rank = RANK.habit;
  readonly activity: string;
  readonly #place: StationPlace;
  #show: Performance;
  #there = false;

  constructor(activity: string, place: StationPlace, luck: number) {
    this.activity = activity;
    this.#place = place;
    this.#show = new Performance(activity, luck);
  }

  begin(p: Person, s: Street): void {
    const [x, , z] = this.#place.position;
    this.#there = p.far(x, z) < 1.2;
    if (this.#there) this.#settle(p);
    else if (!s.send(p, x, z)) this.#there = false;
  }

  #settle(p: Person): void {
    const { position, yaw, exact } = this.#place;
    this.#there = true;
    p.stop();
    if (exact) {
      [p.position.x, p.position.y, p.position.z] = position;
      p.fixed = true;
    }
    p.velocity.x = p.velocity.y = p.velocity.z = 0;
    p.facing = yaw;
    if (p.born === 0) p.handle.yaw = p.yaw = yaw;
    this.#show.begin(p);
  }

  think(p: Person, s: Street, dt: number): boolean {
    const [x, , z] = this.#place.position;
    if (!this.#there) {
      const near = p.far(x, z);
      if (near < 1.2 || (p.arrived && near < 4 && this.#place.exact)) this.#settle(p);
      else if (p.arrived && !s.busy && !s.send(p, x, z)) this.#settle(p);
      return false;
    }
    this.#show.play(p, s, dt);
    return false;
  }

  end(p: Person): void {
    p.fixed = false;
    this.#there = false;
    p.empty();
  }
}

/** Walks to a free seat, sits, gets up again. */
export class Sit implements Task {
  readonly id = 'sit';
  readonly rank = RANK.habit;
  readonly spot: WorldSpot;
  readonly #activity: string;
  #show: Performance;
  #left: number;
  #free: (() => void) | null = null;
  #back: { x: number; y: number; z: number } | null = null;
  #walk = 25;

  constructor(spot: WorldSpot, activity: string, seconds: number, luck: number) {
    this.spot = spot;
    this.#activity = activity;
    this.#show = new Performance(activity, luck);
    this.#left = seconds;
  }

  begin(p: Person, s: Street): void {
    const { position: [x, , z], yaw } = this.spot;
    this.#free = s.spots?.claim(this.spot, p) ?? null;
    // To the feet of the seat, not into it.
    if (this.#free && !s.send(p, x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.6)) this.#left = 0;
  }

  think(p: Person, s: Street, dt: number): boolean {
    if (!this.#free || this.#left <= 0 || s.rain > 0.4) return true;
    const { position: [x, y, z], yaw } = this.spot;
    if (!this.#back) {
      if (p.far(x, z) > (p.arrived ? 2.2 : 0.9)) return p.arrived || (this.#walk -= dt) < 0;
      this.#back = { ...p.position };
      p.stop();
      p.fixed = true;
      const seat = activityOf(this.#activity).seat ?? 0;
      p.position.x = x;
      // On stairs the next step is closer than the floor below a chair: half of that goes to the feet, half to the seat.
      const feet = s.ground(x - Math.sin(yaw) * 0.55, z - Math.cos(yaw) * 0.55, y);
      p.position.y = y - seat + Math.min(0.15, Math.max(0, feet - y + seat) / 2);
      p.position.z = z;
      p.velocity.x = p.velocity.z = 0;
      p.facing = yaw;
      p.handle.yaw = p.yaw = yaw;
      this.#show.begin(p);
    }
    this.#show.play(p, s, dt);
    return (this.#left -= dt) <= 0;
  }

  end(p: Person): void {
    this.#free?.();
    this.#free = null;
    p.fixed = false;
    if (this.#back) Object.assign(p.position, this.#back);
    this.#back = null;
    p.empty();
    p.pose('idle');
  }
}
