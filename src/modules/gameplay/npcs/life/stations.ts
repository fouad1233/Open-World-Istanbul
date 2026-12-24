import type { GameContext, NpcSpot, Point3, Vec3 } from '@contracts';
import { hash2, hash32, headingToYaw } from '@core';
import type { Person } from '../body/person.ts';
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
        const ground = world.surfaceHeight(post.x, post.z), position: Vec3 = [post.x, ground + (spot.y ?? 0), post.z], yaw = headingToYaw(spot.headingDeg);
        // On chairs, decks and steps the author has the last word, on the pavement the map.
        post.person = this.#crowd.spawn({ archetype: spot.archetype, position, yaw, activity: spot.activity, persistent: true, tags: ['station'] });
      }
    }
  }

  forget(p: Person): void {
    for (const post of this.#posts) if (post.person === p) post.person = null;
  }
}
