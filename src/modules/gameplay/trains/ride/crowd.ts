import type { CharacterHandle, CharacterService, Point3 } from '@contracts';
import { hash2 } from '@core';
import type { Platform } from '../scenery/stations.ts';
import type { Place } from '../vehicle/coach.ts';
import { rotate } from '../vehicle/deck.ts';
import type { Train } from '../vehicle/train.ts';

/** People in one train and on one platform; how many of the places are taken by day. */
const IN_TRAIN = 26, ON_PLATFORM = 7, TAKEN = 0.45;
const WALK = 1.25;
const POSES = ['idle', 'phone', 'idle', 'listen'] as const;

interface Rider { handle: CharacterHandle; car: number; place: Place }
interface Waiting { handle: CharacterHandle; x: number; z: number; y: number; yaw: number; /** Seconds until it comes, walks or goes. */ to: Point3 | null; hidden: number; born: boolean }

/** Figures without a brain: they sit, stand, wait, get in and out. They are pictures, not entities, so no wheel can hurt them. */
export class Crowd {
  readonly #people: CharacterService;
  readonly #kinds: readonly string[];
  readonly #trains = new Map<Train, { riders: Rider[]; driver: Rider | null }>();
  readonly #stops = new Map<Platform, Waiting[]>();
  readonly #p: Point3 = { x: 0, y: 0, z: 0 };

  constructor(people: CharacterService) {
    this.#people = people;
    const useful = [...people.archetypes.values()].filter((a) => !a.carries && !a.tags?.some((t) => ['police', 'seller', 'worker'].includes(t))).map((a) => a.id);
    this.#kinds = useful.length ? useful : [...people.archetypes.keys()];
  }

  get count(): number {
    let n = 0;
    for (const t of this.#trains.values()) n += t.riders.length + (t.driver ? 1 : 0);
    for (const s of this.#stops.values()) n += s.length;
    return n;
  }

  /** Is this place in the train taken by somebody? */
  has(t: Train, car: number, place: Place): boolean {
    return this.#trains.get(t)?.riders.some((r) => r.car === car && r.place === place) ?? false;
  }

  #person(seed: number): CharacterHandle {
    return this.#people.create(this.#people.randomLook(this.#kinds[seed % this.#kinds.length]!, seed), { detail: 'crowd' });
  }

  /** Who should be seen now. */
  choose(trains: readonly Train[], platforms: readonly Platform[], busy: number): void {
    for (const [t, c] of this.#trains) if (!trains.includes(t)) {
      for (const r of c.riders) r.handle.dispose();
      c.driver?.handle.dispose();
      this.#trains.delete(t);
    }
    for (const t of trains) if (!this.#trains.has(t)) this.#trains.set(t, this.#fill(t, busy));
    for (const [p, list] of this.#stops) if (!platforms.includes(p)) {
      for (const w of list) w.handle.dispose();
      this.#stops.delete(p);
    }
    for (const p of platforms) if (!this.#stops.has(p)) this.#stops.set(p, this.#gather(p, busy));
  }

  #fill(t: Train, busy: number): { riders: Rider[]; driver: Rider | null } {
    const riders: Rider[] = [], all = t.coaches.flatMap((c, car) => c.places.map((place) => ({ car, place }))), share = Math.min(TAKEN * busy, IN_TRAIN / Math.max(1, all.length));
    for (const [i, a] of all.entries()) {
      const seed = t.run.number * 997 + i * 13 + t.line.id.length;
      if (hash2(seed, i) > share * (a.place.sits ? 1.25 : 0.7)) continue;
      const handle = this.#person(Math.floor(hash2(i, seed) * 1e5));
      handle.play(a.place.sits ? 'sit-ride' : POSES[i % POSES.length]!);
      riders.push({ handle, ...a });
    }
    const car = t.coaches.findIndex((c) => c.driver), place = t.coaches[car]?.driver;
    if (!place || t.line.info.kind === 'cable-car') return { riders, driver: null };
    const handle = this.#person(t.run.number * 31 + 7);
    handle.play('sit-drive');
    return { riders, driver: { handle, car, place } };
  }

  #gather(p: Platform, busy: number): Waiting[] {
    const n = Math.round(ON_PLATFORM * busy * (0.5 + hash2(p.stop, p.u) * 0.7)), long = p.line.circuit.half * 1.3;
    return Array.from({ length: n }, (_, i): Waiting => {
      const seed = p.stop * 131 + i * 17 + p.leg, along = (hash2(seed, 3) - 0.5) * long, aside = (hash2(seed, 5) - 0.35) * Math.min(1.2, p.width * 0.4) * p.side, s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      const w: Waiting = { handle: this.#person(Math.floor(hash2(seed, 9) * 1e5)), x: p.position[0] - s * along + c * aside, y: p.position[1], z: p.position[2] - c * along - s * aside, yaw: p.yaw + (p.side * Math.PI) / 2 + (hash2(seed, 11) - 0.5) * 1.6, to: null, hidden: 0, born: true };
      w.handle.play(POSES[seed % POSES.length]!);
      return w;
    });
  }

  /** After the trains have moved. `driven` = the train whose driver is the player. */
  update(dt: number, driven: Train | null): void {
    const p = this.#p;
    for (const [t, c] of this.#trains) {
      for (const r of c.driver ? [...c.riders, c.driver] : c.riders) {
        const at = t.shown(r.car), [x, y, z] = r.place.position;
        rotate(at.q, x, y - (r.place.sits ? 0 : 0), z, p);
        r.handle.position.x = at.x + p.x;
        r.handle.position.y = at.y + p.y;
        r.handle.position.z = at.z + p.z;
        r.handle.yaw = at.yaw + r.place.yaw;
      }
      if (c.driver) c.driver.handle.visible = t !== driven;
    }
    for (const [stop, list] of this.#stops) {
      const train = [...this.#trains.keys()].find((t) => t.line === stop.line && t.run.stop === stop.stop && t.doors > 0.6);
      for (const [i, w] of list.entries()) {
        const h = w.handle.position;
        if (w.born) {
          w.born = false;
          Object.assign(h, { x: w.x, y: w.y, z: w.z });
          w.handle.yaw = w.yaw;
        }
        if (w.hidden > 0) {
          // The next passenger comes some time after the last one has gone.
          if ((w.hidden -= dt) <= 0) {
            w.handle.visible = true;
            w.born = true;
            w.handle.play(POSES[i % POSES.length]!);
          }
          continue;
        }
        if (!w.to && train && i % 3 !== 2 && train.run.leavesIn > 7) {
          const door = nearestDoor(train, h);
          if (door) {
            w.to = door;
            w.handle.play('walk');
          }
        }
        if (!w.to) continue;
        const dx = w.to.x - h.x, dz = w.to.z - h.z, d = Math.hypot(dx, dz);
        if (d < 0.15 || !train) {
          w.to = null;
          if (d < 1) {
            w.handle.visible = false;
            w.hidden = 12 + i * 9;
          } else w.handle.play('idle');
          continue;
        }
        h.x += (dx / d) * Math.min(d, WALK * dt);
        h.z += (dz / d) * Math.min(d, WALK * dt);
        w.handle.yaw = Math.atan2(-dx, -dz);
      }
    }
  }

  dispose(): void {
    this.choose([], [], 0);
  }
}

function nearestDoor(t: Train, from: Readonly<Point3>): Point3 | null {
  let best: Point3 | null = null, least = 12 * 12;
  const side = t.doorSide * t.sense, p = { x: 0, y: 0, z: 0 };
  for (const [i, c] of t.coaches.entries()) for (const d of c.doors) {
    if (d.side !== side) continue;
    const at = t.shown(i);
    rotate(at.q, d.at[0] * 0.8, d.at[1], d.at[2], p);
    const x = at.x + p.x, z = at.z + p.z, far = (x - from.x) ** 2 + (z - from.z) ** 2;
    if (far < least) [best, least] = [{ x, y: from.y, z }, far];
  }
  return best;
}
