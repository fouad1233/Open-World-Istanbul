import type { EntityRef, Point3, Vec3 } from '@contracts';
import { isFoot } from '../../nav/cells.ts';
import type { Person } from '../../body/person.ts';
import type { Street } from '../street.ts';
import { RANK, start, type Task } from '../task.ts';

/** Away from there, by the way that leads farthest. */
export class Flee implements Task {
  readonly id = 'flee';
  readonly rank = RANK.danger;
  readonly #from: Vec3;
  #left: number;
  #cry: boolean;

  constructor(from: Vec3, seconds: number, cry = true) {
    this.#from = from;
    this.#left = seconds;
    this.#cry = cry;
  }

  begin(p: Person, s: Street): void {
    if (!p.umbrella) p.hold(p.carries);
    this.#run(p, s);
    if (this.#cry && p.distance < 45 && p.rng.chance(0.5)) {
      const line = s.line(p, 'scared');
      if (line) p.say(line, 2.6);
    }
  }

  #run(p: Person, s: Street): void {
    const { x, z } = p.position, ax = x - this.#from[0], az = z - this.#from[2], base = Math.atan2(az, ax);
    for (let k = 0; k < 7; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45 + p.rng.range(-0.2, 0.2), r = p.rng.range(24, 42), to = s.map.snap(x + Math.cos(a) * r, z + Math.sin(a) * r, 8);
      if (to && s.send(p, to.x, to.z, 4.1 * Math.min(1.25, p.stride / 1.25))) return;
      if (s.busy) break;
    }
    // No way found yet: simply off, the walls hold.
    const d = Math.hypot(ax, az) || 1, tx = x + (ax / d) * 7, tz = z + (az / d) * 7;
    if (isFoot(s.map.cell(tx, tz)) && s.map.clear(x, z, tx, tz)) {
      p.path = [{ x: tx, z: tz, cross: false }];
      p.next = 0;
      p.pace = 3.8;
    }
  }

  think(p: Person, s: Street, dt: number): boolean {
    p.fear = Math.max(p.fear, 0.3);
    this.#left -= dt;
    if (p.arrived) {
      if (this.#left <= 0 || p.far(this.#from[0], this.#from[2]) > 60) return true;
      this.#run(p, s);
    }
    return this.#left < -12;
  }

  end(p: Person): void {
    p.fear *= 0.5;
  }
}

/** Hands up, no wrong movement. */
export class Freeze implements Task {
  readonly id = 'freeze';
  readonly rank = RANK.danger;
  #safe = 0;
  #time = 0;

  begin(p: Person, s: Street): void {
    p.hold(null);
    p.pose('hands-up');
    const line = s.line(p, 'mercy');
    if (line) p.say(line, 3);
  }

  think(p: Person, s: Street, dt: number): boolean {
    const me = s.player;
    this.#time += dt;
    if (me) p.turnTo(me.position.x, me.position.z);
    const threat = me?.armed && me.aims && p.far(me.position.x, me.position.z) < 16;
    this.#safe = threat ? 0 : this.#safe + dt;
    if (this.#safe < 1.6 && this.#time < 40) return false;
    if (me) p.later.unshift(new Flee([me.position.x, me.position.y, me.position.z], 12));
    return true;
  }

  end(p: Person): void {
    p.empty();
  }
}

/** From a safe distance to the police. */
export class Call implements Task {
  readonly id = 'call';
  readonly rank = RANK.danger;
  readonly #about: 'weapon' | 'assault' | 'reckless' | 'panic';
  readonly #at: Vec3;
  #left = 5.5;

  constructor(about: 'weapon' | 'assault' | 'reckless' | 'panic', at: Vec3) {
    this.#about = about;
    this.#at = at;
  }

  begin(p: Person, s: Street): void {
    p.hold('phone');
    p.pose('phone');
    p.turnTo(this.#at[0], this.#at[2]);
    const line = s.line(p, 'police-call');
    if (line) p.say(line, 4.5);
  }

  think(p: Person, s: Street, dt: number): boolean {
    if ((this.#left -= dt) > 0) return false;
    s.report(p, this.#about, this.#at);
    return true;
  }

  end(p: Person): void {
    p.empty();
  }
}

/** The brave and the angry. */
export class Fight implements Task {
  readonly id = 'fight';
  readonly rank = RANK.danger;
  readonly target: EntityRef;
  #left = 25;
  #blow = 0.4;

  constructor(target: EntityRef) {
    this.target = target;
  }

  begin(p: Person, s: Street): void {
    p.hold(null);
    const line = s.line(p, 'angry');
    if (line) p.say(line, 2.6);
  }

  think(p: Person, s: Street, dt: number): boolean {
    const t = this.target, { x, z } = t.position, d = p.far(x, z);
    if ((this.#left -= dt) <= 0 || !t.alive || d > 18 || p.health < 35 || (s.player?.armed && t.kind === 'player' && p.kin.courage < 0.95)) {
      if (p.health < 35 || s.player?.armed) p.later.unshift(new Flee([x, t.position.y, z], 10));
      return true;
    }
    p.turnTo(x, z);
    if (d > 1.15) {
      if (p.arrived || p.rng.chance(0.3)) s.send(p, x, z, 3.2);
      return false;
    }
    p.stop();
    if ((this.#blow -= dt) > 0) return false;
    this.#blow = p.rng.range(0.9, 1.7);
    p.pose(p.rng.chance(0.75) ? 'punch' : 'kick', { once: true });
    s.sound(p, 'impact.body', 0.7);
    t.damage?.({ amount: p.rng.range(4, 9), type: 'melee', source: p, impulse: [(x - p.position.x) * 60, 0, (z - p.position.z) * 60] });
    return false;
  }

  end(p: Person): void {
    p.empty();
  }
}

/** On the ground: gets up again, or does not. */
export class Down implements Task {
  readonly id = 'down';
  readonly rank = RANK.body;
  #left: number;
  #rising = false;
  readonly #by: Point3 | null;

  constructor(seconds: number, by: Readonly<Point3> | null) {
    this.#left = seconds;
    this.#by = by ? { ...by } : null;
  }

  begin(p: Person): void {
    p.hold(null);
    p.fixed = false;
    p.pose('knockdown', { once: true });
  }

  think(p: Person, s: Street, dt: number): boolean {
    if (p.flying) return false;
    this.#left -= dt;
    if (!p.alive) {
      if (this.#left < -80 && p.distance > 40) s.vanish(p);
      return false;
    }
    if (!this.#rising && this.#left <= 0) {
      this.#rising = true;
      this.#left = 1.9;
      p.pose('get-up');
      return false;
    }
    if (!this.#rising || this.#left > 0) return false;
    const line = s.line(p, p.kin.courage > 0.4 ? 'angry' : 'hurt');
    if (line) p.say(line, 3);
    if (this.#by && p.kin.courage < 0.7) p.later.unshift(new Flee([this.#by.x, this.#by.y, this.#by.z], 6, false));
    return true;
  }

  end(p: Person): void {
    p.empty();
  }
}

/** Stops and stares at what has happened, some with the telephone up. */
export class Gawk implements Task {
  readonly id = 'gawk';
  readonly rank = RANK.social;
  readonly #at: Vec3;
  #left: number;
  #said = false;

  constructor(at: Vec3, seconds: number) {
    this.#at = at;
    this.#left = seconds;
  }

  begin(p: Person, s: Street): void {
    const [x, , z] = this.#at, d = p.far(x, z), r = p.rng.range(3.2, 6);
    if (d > r + 1.5) {
      const to = s.map.snap(x + ((p.position.x - x) / d) * r, z + ((p.position.z - z) / d) * r, 3);
      if (to) s.send(p, to.x, to.z, p.stride * 1.2);
    }
  }

  think(p: Person, s: Street, dt: number): boolean {
    if (!p.arrived) return (this.#left -= dt) < 0;
    p.turnTo(this.#at[0], this.#at[2]);
    if (!this.#said) {
      this.#said = true;
      const film = p.rng.chance(0.35);
      if (film) {
        p.hold('phone');
        p.pose('phone');
        p.handle.playClip?.('phone.text');
      } else p.pose(p.rng.chance(0.4) ? 'listen' : 'idle');
      const line = p.rng.chance(0.5) ? s.line(p, 'gawk') : null;
      if (line) p.say(line, 3.5);
    }
    return (this.#left -= dt) < 0;
  }

  end(p: Person): void {
    p.empty();
  }
}

/** Fear for a moment: what it becomes depends on courage and distance. */
export function frighten(p: Person, s: Street, at: Vec3, strength: number, about: 'weapon' | 'assault' | 'panic'): void {
  if (!p.alive || p.persistent && p.fixed && p.tags.has('interior')) return;
  p.fear = Math.min(1, p.fear + strength);
  const d = p.far(at[0], at[2]);
  if (p.tags.has('police')) return;
  if (d > 22 && p.rng.chance(0.3)) start(p, s, new Call(about, at));
  else if (d > 26 && p.rng.chance(0.4)) start(p, s, new Gawk(at, p.rng.range(6, 14)));
  else start(p, s, new Flee(at, p.rng.range(9, 20)));
}
