import type { GameContext, NpcSpot, Point3, Vec3 } from '@contracts';
import { hash2, hash32, headingToYaw } from '@core';
import type { Person } from '../body/person.ts';
import { activityOf } from '../mind/activities.ts';
import { ledgeNear } from '../nav/ledge.ts';
import type { City } from './city.ts';
import type { Crowd } from './crowd.ts';
import type { Population } from './population.ts';

const NEAR = 150, GONE = 185;

interface Post { spot: NpcSpot; x: number; z: number; key: number; person: Person | null }

/** The people a district has put somewhere by hand: the tea man at the tower, the dancers on the square. */
export class Stations {
  readonly #ctx: GameContext;
  readonly #city: City;
  readonly #crowd: Crowd;
  readonly #population: Population;
  readonly #posts: Post[] = [];
  #wait = 0;

  constructor(ctx: GameContext, city: City, crowd: Crowd, population: Population) {
    this.#ctx = ctx;
    this.#city = city;
    this.#crowd = crowd;
    this.#population = population;
    const world = ctx.services.get('world');
    for (const d of world.districts.values()) for (const spot of d.people ?? []) this.#posts.push({ spot, ...world.toLocal(spot.at), key: hash32(`${d.id}:${this.#posts.length}`), person: null });
  }

  get here(): number {
    return this.#posts.filter((p) => p.person).length;
  }

  update(dt: number, focus: Readonly<Point3>): void {
    if ((this.#wait -= dt) > 0) return;
    this.#wait = 0.5;
    const { hour, weekday } = this.#city, world = this.#ctx.services.get('world');
    let budget = 4;
    for (const post of this.#posts) {
      const d = Math.hypot(post.x - focus.x, post.z - focus.z), { spot } = post, [from, to] = spot.hours ?? [0, 24], open = from <= to ? hour >= from && hour < to : hour >= from || hour < to;
      const wanted = open && hash2(post.key, weekday, 5) < (spot.chance ?? 1) && !(this.#city.rain > 0.5 && /dance|halay|selfie|play/.test(spot.activity));
      if (post.person) {
        if (d < GONE && wanted) continue;
        if (d < GONE && !this.#population.hidden(post.x, focus.y, post.z)) continue;
        this.#crowd.vanish(post.person);
        post.person = null;
      } else if (wanted && d < NEAR && budget > 0 && this.#city.map.sheet(post.x, post.z)) {
        budget--;
        const { position, yaw } = this.#place(post, spot);
        post.person = this.#crowd.spawn({ archetype: spot.archetype, position, yaw, activity: spot.activity, persistent: true, tags: ['station'] });
      }
    }
  }

  /** On chairs, decks and steps the author has the last word, on the pavement the map. */
  #place({ x, z }: Post, spot: NpcSpot): { position: Vec3; yaw: number } {
    const world = this.#ctx.services.get('world'), { floors } = this.#city.map, yaw = headingToYaw(spot.headingDeg), floor = floors?.height(x, z) ?? -Infinity;
    if (spot.y !== undefined) return { position: [x, Math.max(floor > -Infinity ? world.groundHeight(x, z) + spot.y : world.surfaceHeight(x, z) + spot.y, floor), z], yaw };
    const seat = activityOf(spot.activity).seat, near = seat && floors ? ledgeNear((px, pz) => (floors.blocked(px, pz) ? NaN : world.surfaceHeight(px, pz)), x, z, yaw) : null;
    // A step is rarely as high as a chair: half of the difference goes to the feet, half to the seat.
    if (near) return { position: [near.x, (near.top - seat! + near.foot) / 2, near.z], yaw: near.yaw };
    return { position: [x, world.surfaceHeight(x, z), z], yaw };
  }

  /** The ground in this rectangle changed: everybody takes the place again. */
  replace(inside: (x: number, z: number) => boolean): void {
    for (const post of this.#posts) if (post.person && inside(post.x, post.z)) {
      this.#crowd.vanish(post.person);
      post.person = null;
      this.#wait = 0;
    }
  }

  forget(p: Person): void {
    for (const post of this.#posts) if (post.person === p) post.person = null;
  }
}
