import type { Person } from '../body/person.ts';
import type { Street } from '../mind/street.ts';
import { RANK, type Task } from '../mind/task.ts';
import type { FootMap } from '../nav/foot-map.ts';

const SIZE = 0.11;

/** A plastic ball: rolls, bounces off walls, stops. Drawn by `life/balls.ts`. */
export class Ball {
  static readonly all = new Set<Ball>();
  readonly position = { x: 0, y: 0, z: 0 };
  readonly velocity = { x: 0, y: 0, z: 0 };
  /** Radians it has rolled. */
  rolled = 0;
  readonly #map: FootMap;

  constructor(map: FootMap, x: number, z: number) {
    this.#map = map;
    Object.assign(this.position, { x, z });
    Ball.all.add(this);
  }

  update(dt: number, ground: (x: number, z: number, from: number) => number): void {
    const { position: p, velocity: v } = this;
    if (v.x || v.y || v.z) {
      if (!this.#map.free(p.x + v.x * dt, p.z)) v.x *= -0.6;
      if (!this.#map.free(p.x, p.z + v.z * dt)) v.z *= -0.6;
      p.x += v.x * dt;
      p.z += v.z * dt;
      p.y += v.y * dt;
      v.y -= 9.81 * dt;
      const k = Math.exp(-dt * 0.55), speed = Math.hypot(v.x, v.z);
      this.rolled += (speed * dt) / SIZE;
      v.x *= k;
      v.z *= k;
      if (speed < 0.12) v.x = v.z = 0;
    }
    const g = ground(p.x, p.z, p.y + 1) + SIZE;
    if (p.y < g || p.y > g + 40) {
      p.y = g;
      v.y = v.y < -1 ? -v.y * 0.55 : 0;
    }
  }

  dispose(): void {
    Ball.all.delete(this);
  }
}

/** Children with a ball: whoever is nearest runs and passes, the others wait, shout, spread out. */
export class Play implements Task {
  readonly id = 'station';
  readonly rank = RANK.habit;
  readonly #ball: Ball;
  readonly #team: readonly Person[];
  readonly #home: { x: number; z: number };
  #kick = 0;
  #post = { x: 0, z: 0 };

  constructor(ball: Ball, team: readonly Person[], home: { x: number; z: number }) {
    this.#ball = ball;
    this.#team = team;
    this.#home = home;
  }

  begin(p: Person): void {
    p.hold(null);
    this.#post = { x: p.position.x, z: p.position.z };
  }

  think(p: Person, s: Street, dt: number): boolean {
    const b = this.#ball.position, d = p.far(b.x, b.z), first = this.#team.every((q) => q === p || q.far(b.x, b.z) >= d || q.task?.id !== 'station');
    this.#kick -= dt;
    if (first && Math.hypot(b.x - this.#home.x, b.z - this.#home.z) > 14) Object.assign(b, this.#home);
    if (first && d < 0.8 && this.#kick <= 0) {
      const mates = this.#team.filter((q) => q !== p), to = mates.length ? p.rng.pick(mates) : p, dx = to.position.x - b.x, dz = to.position.z - b.z, l = Math.hypot(dx, dz) || 1, power = 2.2 + l * 0.75;
      Object.assign(this.#ball.velocity, { x: (dx / l) * power + p.rng.range(-0.4, 0.4), y: p.rng.range(0, 1.8), z: (dz / l) * power + p.rng.range(-0.4, 0.4) });
      p.stop();
      p.turnTo(to.position.x, to.position.z);
      p.pose('kick', { once: true });
      s.sound(p, 'impact.wood', 0.25);
      this.#kick = 1.3;
      const line = p.rng.chance(0.25) ? s.line(p, 'play') : null;
      if (line) p.say(line, 2.4);
    } else if (first && d >= 0.8) {
      p.path = [{ x: b.x, z: b.z, cross: false }];
      p.next = 0;
      p.pace = d > 2 ? 3 : 1.6;
    } else if (this.#kick <= 0) {
      p.turnTo(b.x, b.z);
      if (p.arrived && p.far(this.#post.x, this.#post.z) > 1.6) {
        p.path = [{ ...this.#post, cross: false }];
        p.next = 0;
        p.pace = 1.7;
      } else if (p.arrived && !p.moving) p.pose('idle');
    }
    return false;
  }
}
