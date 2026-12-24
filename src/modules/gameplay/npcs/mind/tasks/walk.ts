import type { Person } from '../../body/person.ts';
import type { Course } from '../../nav/routes.ts';
import type { Street } from '../street.ts';
import { finish, RANK, start, type Task } from '../task.ts';
import { Pause, Sit } from './act.ts';

/** Through the streets, leg by leg, with a break now and then. */
export class Stroll implements Task {
  readonly id = 'stroll';
  readonly rank = RANK.habit;
  readonly #pace: number;
  /** Never stops: joggers, people late for work. */
  readonly #driven: boolean;
  #course: Course | null = null;
  #failed = 0;
  /** Crossed a square on their own line; the street has to be found again. */
  #off = false;
  #legs = 0;
  #break: number;

  constructor(luck: number, pace = 1, driven = false) {
    this.#pace = pace;
    this.#driven = driven;
    this.#break = 25 + luck * 90;
  }

  begin(p: Person, s: Street): void {
    p.empty();
    this.#course = s.routes.join(p.position.x, p.position.z, p.rng, this.#legs || p.born ? p.yaw : undefined);
    this.#leg(p, s);
  }

  #leg(p: Person, s: Street): void {
    if (s.busy) return;
    const square = p.rng.chance(0.65) ? s.routes.across(p.position.x, p.position.z, p.yaw, p.rng) : null;
    if (square && s.send(p, square.x, square.z, p.stride * this.#pace)) {
      this.#failed = 0;
      this.#legs++;
      this.#off = true;
      return;
    }
    if (this.#off) {
      this.#off = false;
      this.#course = s.routes.join(p.position.x, p.position.z, p.rng, p.yaw);
    }
    const to = this.#course ? s.routes.ahead(this.#course, p.rng.range(26, 52), p.rng) : s.map.snap(p.position.x + p.rng.range(-24, 24), p.position.z + p.rng.range(-24, 24), 6);
    if (to && s.send(p, to.x, to.z, p.stride * this.#pace)) {
      this.#failed = 0;
      this.#legs++;
      return;
    }
    if (++this.#failed > 2) this.#course = s.routes.join(p.position.x, p.position.z, p.rng);
  }

  think(p: Person, s: Street, dt: number): boolean {
    this.#break -= dt;
    if (p.jams > 4) s.vanish(p);
    // The next leg is planned while the last steps of this one are walked: nobody stops at every corner.
    if (p.arrived || (p.next === p.path.length - 1 && p.far(p.path[p.next]!.x, p.path[p.next]!.z) < 1.6 && !p.path[p.next]!.cross)) {
      if (this.#break <= 0 && !this.#driven && p.arrived) return this.#rest(p, s);
      this.#leg(p, s);
      if (this.#failed > 5) s.vanish(p);
    } else if (this.#break < -20 && !this.#driven && !p.path[p.next]?.cross) return this.#rest(p, s);
    return false;
  }

  /** Something from the habits of this kind of person. */
  #rest(p: Person, s: Street): boolean {
    this.#break = p.rng.range(40, 140);
    const next = pastime(p, s);
    if (next) p.later.push(next);
    return next !== null;
  }
}

/** What this person feels like now, or null = walk on. */
export function pastime(p: Person, s: Street): Task | null {
  const wish = p.rng.weighted(p.kin.activities as Record<string, number>), { x, z } = p.position, luck = p.rng.next(), crowded = p.party !== null;
  if (wish === 'sit' || wish === 'tea') {
    if (s.rain > 0.2) return null;
    const cafe = wish === 'tea', spot = s.spots?.nearestFree(x, z, 26, (t) => t.kind === 'seat' && !t.on && Math.abs(t.position[1] - p.position.y) < 2 && (!cafe || t.tags?.includes('cafe') === true || t.pose === 'sit-tea'));
    if (spot) return new Sit(spot, spot.pose === 'sit-tea' || cafe ? 'sit-tea' : 'sit', p.rng.range(40, 180), luck);
    return null;
  }
  if (wish === 'shop') {
    const door = s.door(x, z, 40, p.rng);
    return door ? new Errand(door) : null;
  }
  if (wish === 'photo') {
    const sight = s.sight(x, z);
    return new Pause(sight && p.rng.chance(0.6) ? 'selfie' : 'photo', p.rng.range(8, 22), luck, sight && p.rng.chance(0.5) ? { x: 2 * x - sight.x, z: 2 * z - sight.z } : sight);
  }
  if (wish === 'phone') return new Pause(p.rng.chance(0.5) ? 'phone' : 'text', p.rng.range(10, 40), luck);
  if (wish === 'map') return new Pause('map', p.rng.range(10, 25), luck);
  if (wish === 'talk' && crowded) return new Pause('talk', p.rng.range(15, 45), luck);
  if (wish === 'stand' && s.rain < 0.2) {
    // A railing with a view beats the middle of the pavement.
    const rail = s.spots?.nearestFree(x, z, 14, (t) => t.kind === 'lean' && !t.on && Math.abs(t.position[1] - p.position.y) < 1.5);
    if (rail) return new Sit(rail, 'rail', p.rng.range(20, 90), luck);
  }
  if (wish === 'stand' || wish === 'patrol') return new Pause('stand', p.rng.range(6, 25), luck);
  return null;
}

/** To a door and in: out of the world. */
export class Errand implements Task {
  readonly id = 'errand';
  readonly rank = RANK.habit;
  readonly #door: { x: number; z: number; yaw: number };
  #left = 70;

  constructor(door: { x: number; z: number; yaw: number }) {
    this.#door = door;
  }

  begin(p: Person, s: Street): void {
    const { x, z, yaw } = this.#door, to = s.map.snap(x - Math.sin(yaw) * 0.9, z - Math.cos(yaw) * 0.9, 3);
    if (!to || !s.send(p, to.x, to.z)) this.#left = 0;
  }

  think(p: Person, s: Street, dt: number): boolean {
    if ((this.#left -= dt) <= 0) return true;
    if (!p.arrived) return false;
    for (const m of [...(p.party?.members ?? [p])]) s.vanish(m);
    return true;
  }
}

/** Stays with the leader of the party and does what the group does. */
export class Together implements Task {
  readonly id = 'together';
  readonly rank = RANK.habit;
  #show = 0;
  #talk = 0;

  begin(p: Person): void {
    p.empty();
  }

  think(p: Person, s: Street, dt: number): boolean {
    const party = p.party, leader = party?.leader;
    if (!leader || leader === p) return true;
    const { x, z } = leader.position, far = p.far(x, z);
    p.pace = p.stride;
    if (far > 45) {
      party.leave(p);
      return true;
    }
    if (far > 3.5 && p.arrived && !s.busy) s.send(p, x, z, p.stride * 1.4);
    if (leader.moving || p.moving) {
      this.#show = 0;
      if ((this.#talk -= dt) < 0) {
        // Chatting on the way.
        this.#talk = p.rng.range(4, 14);
        const who = p.rng.chance(0.5) ? p : leader, line = p.distance < 22 && p.rng.chance(0.35) ? s.line(who, party.kind === 'patrol' ? 'idle' : party.kind === 'fans' ? 'fans' : p.tags.has('child') ? 'kid' : 'gossip') : null;
        if (p.party!.kind !== 'fans' && !who.umbrella) who.gesture('talk', true);
        if (line) who.say(line, 3.2);
      }
      return false;
    }
    p.turnTo(x, z);
    if ((this.#show -= dt) <= 0) {
      this.#show = p.rng.range(3, 9);
      p.pose(p.rng.chance(0.4) ? 'talk' : p.rng.chance(0.6) ? 'listen' : 'idle');
      const line = p.distance < 22 && p.rng.chance(0.3) ? s.line(p, 'gossip') : null;
      if (line) p.say(line, 3.2);
    }
    return false;
  }
}

/** Waits at a stop until something arrives, then boards. */
export class Wait implements Task {
  readonly id = 'station';
  readonly rank = RANK.habit;
  readonly #spot: { x: number; z: number; yaw: number };
  #show: Pause;
  #boarding: { x: number; z: number } | null = null;

  constructor(spot: { x: number; z: number; yaw: number }, activity: string, luck: number) {
    this.#spot = spot;
    this.#show = new Pause(activity, 1e9, luck);
  }

  begin(p: Person, s: Street): void {
    if (p.far(this.#spot.x, this.#spot.z) > 1) s.send(p, this.#spot.x, this.#spot.z);
    p.facing = this.#spot.yaw;
    this.#show.begin(p);
  }

  think(p: Person, s: Street, dt: number): boolean {
    if (this.#boarding) {
      if (p.arrived || p.far(this.#boarding.x, this.#boarding.z) < 1.4) s.vanish(p);
      return false;
    }
    for (const m of s.movers) {
      if (m.speed > 0.4 || (m.kind !== 'bus' && m.kind !== 'tram' && m.kind !== 'minibus') || p.far(m.x, m.z) > m.long + 7) continue;
      const side = Math.cos(m.yaw) * (p.position.x - m.x) - Math.sin(m.yaw) * (p.position.z - m.z) > 0 ? 1 : -1, off = p.rng.range(-0.6, 0.6) * m.long;
      this.#boarding = { x: m.x + Math.cos(m.yaw) * side * (m.wide + 0.5) - Math.sin(m.yaw) * off, z: m.z - Math.sin(m.yaw) * side * (m.wide + 0.5) - Math.cos(m.yaw) * off };
      this.#show.end(p);
      if (!s.send(p, this.#boarding.x, this.#boarding.z, p.stride * 1.2)) this.#boarding = null;
      return false;
    }
    if (p.arrived) this.#show.think(p, s, dt);
    return false;
  }

  end(p: Person): void {
    this.#show.end(p);
  }
}

/** The next thing somebody does when nothing is going on. */
export function carryOn(p: Person, s: Street): void {
  if (p.task) finish(p, s);
  const next = p.later.shift();
  if (next) return void start(p, s, next);
  if (p.party && p.party.leader !== p) return void start(p, s, new Together());
  const jog = p.tags.has('jogger'), late = p.tags.has('hurry');
  start(p, s, new Stroll(p.rng.next(), jog ? 2.05 : late ? 1.22 : 1, jog || late));
}
