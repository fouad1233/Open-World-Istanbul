import type { GameContext, PhysicsLayer, Point3, Vehicle } from '@contracts';
import '@contracts/ext/spots.ts';
import '@contracts/ext/environment.ts';
import { TAU } from '@core';
import type { Creature } from './creature.ts';
import type { Morsel, Mover, Surroundings, Vessel } from './surroundings.ts';

/** Movers farther away than this mean nothing to anybody. */
const REACH = 110;
/** Seconds between two looks around. */
const REFRESH = 0.12;
const DOWN = { x: 0, y: -1, z: 0 };
const SOLID: readonly PhysicsLayer[] = ['static', 'vehicle', 'prop'];
const WALLS: readonly PhysicsLayer[] = ['static', 'vehicle'];
const MAX_MOVERS = 96;

/** The real world, as far as animals understand it. */
export class Senses implements Surroundings {
  now = 0;
  night = 0;
  rain = 0;
  wind: Point3 = { x: 0, y: 0, z: 0 };
  player: Surroundings['player'] = null;
  readonly movers: Mover[] = [];
  readonly vessels: Vessel[] = [];
  readonly food: Morsel[] = [];
  readonly #ctx: GameContext;
  readonly #pool: Mover[] = Array.from({ length: MAX_MOVERS }, () => ({ kind: 'person', x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, size: 0 }));
  readonly #vessels = new Map<Vehicle, Vessel>();
  readonly #self = { position: { x: 0, y: 0, z: 0 } as Readonly<Point3>, velocity: { x: 0, y: 0, z: 0 } as Readonly<Point3>, speed: 0, onFoot: true };
  readonly #from: Point3 = { x: 0, y: 0, z: 0 };
  readonly #way: Point3 = { x: 0, y: 0, z: 0 };
  #wait = 0;
  #animals: Iterable<Creature> = [];

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  /** `at` = the middle of what matters. */
  update(dt: number, animals: Iterable<Creature>, at: Readonly<Point3>): void {
    this.now += dt;
    this.#animals = animals;
    const { services } = this.#ctx, player = services.tryGet('player');
    if (player) {
      const s = this.#self;
      s.position = player.position;
      s.velocity = player.velocity;
      s.speed = Math.hypot(player.velocity.x, player.velocity.z);
      s.onFoot = !player.vehicle;
      this.player = s;
    }
    if ((this.#wait -= dt) > 0) return;
    this.#wait = REFRESH;
    const env = services.tryGet('environment');
    if (env) {
      this.night = env.night;
      this.rain = env.rain ?? 0;
      this.wind = env.wind;
    }
    for (let i = this.food.length - 1; i >= 0; i--) if (this.food[i]!.left <= 0 || this.food[i]!.until < this.now) this.food.splice(i, 1);
    this.movers.length = this.vessels.length = 0;
    for (const v of services.tryGet('vehicles')?.all ?? []) {
      const { x, z } = v.position, long = v.def.dimensions.length, speed = Math.hypot(v.velocity.x, v.velocity.z);
      if (v.def.kind === 'boat' && long > 14 && Math.abs(x - at.x) < 400 && Math.abs(z - at.z) < 400) this.#vessel(v, long);
      if (speed < 0.6 || Math.abs(x - at.x) > REACH || Math.abs(z - at.z) > REACH) continue;
      const kind = v.def.kind === 'boat' ? 'boat' : v.def.class === 'motorcycle' || v.def.class === 'scooter' ? 'bike' : 'car';
      if (v.def.kind !== 'plane' && v.def.kind !== 'helicopter') this.#mover(kind, v.position, v.velocity, speed, long * 0.45);
    }
    for (const p of services.tryGet('entities')?.near(at, 60, ['npc']) ?? []) {
      const speed = Math.hypot(p.velocity.x, p.velocity.z);
      if (speed > 2.2) this.#mover('person', p.position, p.velocity, speed, 0.3);
    }
    for (const c of animals) {
      if (c.species !== 'dog' || c.mode === 'rest') continue;
      this.#mover('dog', c.position, c.velocity, Math.hypot(c.velocity.x, c.velocity.z), 0.5);
    }
  }

  #mover(kind: Mover['kind'], p: Readonly<Point3>, v: Readonly<Point3>, speed: number, size: number): void {
    const m = this.#pool[this.movers.length];
    if (!m) return;
    m.kind = kind;
    m.x = p.x;
    m.y = p.y;
    m.z = p.z;
    m.vx = v.x;
    m.vz = v.z;
    m.speed = speed;
    m.size = size;
    this.movers.push(m);
  }

  /** The same object every time: gulls remember their ferry by it. */
  #vessel(v: Vehicle, length: number): void {
    let known = this.#vessels.get(v);
    if (!known) {
      if (this.#vessels.size > 40) this.#vessels.clear();
      this.#vessels.set(v, (known = { position: v.position, velocity: v.velocity, yaw: v.yaw, length }));
    }
    known.yaw = v.yaw;
    this.vessels.push(known);
  }

  ground(x: number, z: number, from?: number): number {
    const world = this.#ctx.services.get('world'), y = world.surfaceHeight(x, z, from);
    if (y > 0.15 || !world.isWater(x, z)) return y;
    return this.#ctx.services.tryGet('water')?.heightAt(x, z) ?? 0;
  }

  water(x: number, z: number): boolean {
    return this.#ctx.services.get('world').isWater(x, z);
  }

  walkable(x: number, z: number): number {
    const world = this.#ctx.services.get('world');
    return world.isWater(x, z) || world.isInsideBuilding(x, z) ? 0 : world.groundAt(x, z).walk;
  }

  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const world = this.#ctx.services.get('world'), d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.2);
    for (let i = 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      if (world.isInsideBuilding(x, z) || world.isWater(x, z)) return false;
    }
    const physics = this.#ctx.services.tryGet('physics');
    if (!physics || d < 0.3) return true;
    const f = this.#from, w = this.#way, y = world.surfaceHeight(ax, az), dy = world.surfaceHeight(bx, bz) - y, l = Math.hypot(d, dy);
    f.x = ax;
    f.y = y + 0.3;
    f.z = az;
    w.x = (bx - ax) / l;
    w.y = dy / l;
    w.z = (bz - az) / l;
    return !physics.raycast(f, w, l, { layers: WALLS });
  }

  top(x: number, z: number, from: number): number | null {
    const f = this.#from;
    f.x = x;
    f.y = from;
    f.z = z;
    const hit = this.#ctx.services.tryGet('physics')?.raycast(f, DOWN, from - this.ground(x, z, from) - 0.15, { layers: SOLID });
    return hit && hit.normal[1] > 0.75 ? hit.point[1] : null;
  }

  voice(c: Creature, sound: string, volume = 1): void {
    this.#ctx.services.tryGet('audio')?.play(sound, { position: c.position, volume, rate: 1.08 - (c.scale - 1) * 0.8 + (c.trust - 0.5) * 0.12 });
  }

  /** One cat per bonnet. */
  #taken(c: Creature, x: number, z: number, elbow = 0.6): boolean {
    for (const o of this.#animals) if (o !== c && o.perch !== null && Math.abs(o.position.x - x) < elbow && Math.abs(o.position.z - z) < elbow) return true;
    return false;
  }

  perch(c: Creature, radius: number): ReturnType<Surroundings['perch']> {
    const { services } = this.#ctx, { x, y, z } = c.position, spots = services.tryGet('spots');
    // Warm bonnets first, then chairs, then whatever stands about: walls, sills, steps.
    if (this.rain < 0.2) {
      for (const v of services.tryGet('vehicles')?.all ?? []) {
        if (v.def.kind !== 'car' || Math.hypot(v.position.x - x, v.position.z - z) > radius + 2 || Math.hypot(v.velocity.x, v.velocity.z) > 0.1 || v.driver || c.rng.chance(0.45)) continue;
        const ahead = v.def.dimensions.length * c.rng.range(0.3, 0.37), side = v.def.dimensions.width * c.rng.range(-0.2, 0.2), sn = Math.sin(v.yaw), cs = Math.cos(v.yaw);
        const px = v.position.x - sn * ahead + cs * side, pz = v.position.z - cs * ahead - sn * side, top = this.top(px, pz, v.position.y + 2.6);
        if (top !== null && top - v.position.y < 1.35 && !this.#taken(c, px, pz)) return { x: px, y: top, z: pz, yaw: v.yaw + c.rng.range(-0.5, 0.5) + (c.rng.chance(0.5) ? Math.PI / 2 : 0), release: null };
      }
    }
    if (spots) {
      for (const s of spots.near(x, z, radius, 'seat')) {
        if (s.on || !spots.isFree(s) || Math.abs(s.position[1] - y) > 1.6 || c.rng.chance(0.5)) continue;
        const release = spots.claim(s, c);
        if (release) return { x: s.position[0], y: s.position[1], z: s.position[2], yaw: s.yaw + c.rng.range(-0.4, 0.4), release };
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = c.rng.next() * TAU, r = c.rng.range(0.5, radius), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, floor = this.ground(px, pz, y + 1);
      if (Math.abs(floor - y) > 2) continue;
      const top = this.top(px, pz, floor + 2.3);
      if (top === null || top - floor < 0.25 || top - floor > 1.9) continue;
      // Wide enough for four paws: the same height a little further along one direction.
      const level = (yaw: number, d: number): boolean => Math.abs((this.top(px - Math.sin(yaw) * d, pz - Math.cos(yaw) * d, top + 0.4) ?? -99) - top) < 0.06;
      // Across it needs the width of a cat, or it would balance on the back of a chair.
      const along = [0, Math.PI / 2].find((b) => [-0.16, 0.16].every((d) => level(b, d)) && [-0.05, 0.05].every((d) => level(b + Math.PI / 2, d)));
      if (along !== undefined && !this.#taken(c, px, pz)) return { x: px, y: top, z: pz, yaw: along + (c.rng.chance(0.5) ? Math.PI : 0), release: null };
    }
    return null;
  }

  roost(c: Creature, radius: number): Point3 | null {
    const world = this.#ctx.services.get('world'), { x, z } = c.home;
    for (let i = 0; i < 4; i++) {
      const a = c.rng.next() * TAU, r = c.rng.range(4, radius);
      let px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (world.isInsideBuilding(px, pz)) {
        // To the edge of the roof on the side of its home: a gull wants to see the street.
        const sx = (x - px) / r, sz = (z - pz) / r;
        for (let k = 0; k < 24 && world.isInsideBuilding(px + sx * 0.8, pz + sz * 0.8); k++) {
          px += sx * 0.8;
          pz += sz * 0.8;
        }
      }
      const floor = world.surfaceHeight(px, pz), top = this.top(px, pz, floor + 70);
      if (top !== null && top > floor + 2.4 && !this.#taken(c, px, pz)) return { x: px, y: top, z: pz };
    }
    return null;
  }
}
