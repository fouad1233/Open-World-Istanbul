import type { NpcCommand, Vehicle } from '@contracts';
import type { Person } from '../../body/person.ts';
import type { Street } from '../street.ts';
import { RANK, type Task } from '../task.ts';
import { Fight, Flee } from './danger.ts';

/** A command from a mission, an interaction, another module. Lasts until it is done, or until `release` when it has no end. */
export class Ordered implements Task {
  readonly id = 'ordered';
  readonly rank = RANK.ordered;
  readonly #cmd: NpcCommand;
  /** `fight` and `flee` are done by the tasks that know how. */
  readonly #by: Task | null;
  #left = Infinity;
  #wait = 0;
  /** Seconds at the goal: whoever was sent there waits for the next word, passers-by not for ever. */
  #there = -1;

  constructor(cmd: NpcCommand) {
    this.#cmd = cmd;
    this.#by = cmd.type === 'attack' ? new Fight(cmd.target) : cmd.type === 'flee' ? new Flee(cmd.from, 12) : null;
    if (cmd.type === 'animate') this.#left = cmd.seconds ?? Infinity;
  }

  begin(p: Person, s: Street): void {
    const c = this.#cmd;
    this.#by?.begin?.(p, s);
    if (c.type === 'animate') p.pose(c.animation);
    if (c.type === 'goto') this.#go(p, s, c.to[0], c.to[2], c.speed === 'run');
  }

  /** Far goals are reached in stages: a search looks only about a hundred metres far. */
  #go(p: Person, s: Street, x: number, z: number, run: boolean): void {
    const d = p.far(x, z), k = Math.min(1, 80 / (d || 1)), px = p.position.x + (x - p.position.x) * k, pz = p.position.z + (z - p.position.z) * k, pace = run ? 3.6 : p.stride;
    const to = k === 1 && s.map.free(px, pz) ? { x: px, z: pz } : s.map.snap(px, pz, 12);
    if (s.busy) {
      this.#wait = 0;
      return;
    }
    if (to && s.send(p, to.x, to.z, pace)) return;
    // Off the map of the streets, a room for example: straight there.
    if (!s.map.free(p.position.x, p.position.z)) {
      p.path = [{ x, z, cross: false }];
      p.next = 0;
      p.pace = pace;
    }
  }

  think(p: Person, s: Street, dt: number): boolean {
    const c = this.#cmd;
    this.#left -= dt;
    this.#wait -= dt;
    if (this.#by) return this.#by.think(p, s, dt);
    switch (c.type) {
      case 'goto': {
        const d = p.far(c.to[0], c.to[2]);
        if (this.#there >= 0 || d < 1 || (p.arrived && d < 2.5)) {
          if (this.#there < 0) p.stop();
          this.#there = Math.max(0, this.#there) + dt;
          if (!p.moving) p.pose('idle');
          return !p.persistent && this.#there > 20;
        }
        if (p.arrived && this.#wait <= 0) {
          this.#wait = 1.5;
          this.#go(p, s, c.to[0], c.to[2], c.speed === 'run');
        }
        return false;
      }
      case 'follow': {
        const { x, z } = c.target.position, d = p.far(x, z), keep = c.distance ?? 2, speed = Math.hypot(c.target.velocity.x, c.target.velocity.z);
        if (!c.target.alive) return true;
        if (d < keep) {
          p.stop();
          p.turnTo(x, z);
          if (!p.moving) p.pose('idle');
        } else if (this.#wait <= 0) {
          this.#wait = 0.7;
          this.#go(p, s, x, z, d > keep + 5 || speed > 2.2);
        }
        return false;
      }
      case 'enter': {
        const v = c.vehicle as Vehicle, d = p.far(v.position.x, v.position.z);
        if (d > 3.4) {
          if (this.#wait <= 0) {
            this.#wait = 1;
            this.#go(p, s, v.position.x, v.position.z, false);
          }
          return false;
        }
        s.vanish(p);
        return true;
      }
      case 'animate':
        // Whoever was walking comes to a stand first.
        if (!p.moving) p.pose(c.animation);
        return this.#left <= 0;
      default:
        return this.#left <= 0;
    }
  }

  end(p: Person, s: Street): void {
    this.#by?.end?.(p, s);
    p.stop();
    p.empty();
  }
}

/** In a conversation with the player: stands, looks at them, listens. */
export class Chat implements Task {
  readonly id = 'chat';
  readonly rank = RANK.talk;
  over = false;
  #speaks = 0;

  begin(p: Person): void {
    p.pose('listen');
  }

  /** The mouth moves while a line is on the screen. */
  speak(p: Person, seconds: number): void {
    this.#speaks = seconds;
    p.pose('talk');
  }

  think(p: Person, s: Street, dt: number): boolean {
    const me = s.player;
    if (me) {
      if (!p.fixed) p.turnTo(me.position.x, me.position.z);
      p.handle.lookAt({ x: me.position.x, y: me.position.y + 1.6, z: me.position.z });
      if (p.far(me.position.x, me.position.z) > 5) this.over = true;
    }
    if (this.#speaks > 0 && (this.#speaks -= dt) <= 0) p.pose('listen');
    return this.over;
  }

  end(p: Person): void {
    p.handle.lookAt(null);
  }
}
