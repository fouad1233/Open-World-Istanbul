import type { GameContext, Point3 } from '@contracts';
import { hash2 } from '@core';
import type { Creature } from './creature.ts';
import type { Picture } from './picture.ts';
import { CELL, densityOf, planCell, RANGE, SQUARES, type CellPlan, type Terrain } from './population.ts';
import type { Roster } from './roster.ts';

const KINDS = ['street', 'birds', 'flock'] as const;
type Kind = (typeof KINDS)[number];
/** Metres at which an animal that appears would be noticed. */
const NOTICED = { cat: 75, dog: 100, gull: 200, crow: 160, pigeon: 120, horse: 200, dolphin: 300 } as const;
/** Cells looked at per frame. */
const PACE = 6;
/** Minutes between two visits of dolphins, on average. */
const DOLPHINS = 7;
/** Metres at which a famous square settles its flock, and at which the streets begin to leave room for it. */
const SQUARE = 170, AHEAD = 320;

interface Home { plan: CellPlan; animals: Partial<Record<Kind, Creature[]>>; x: number; z: number }

/** Fills the surroundings of the player with the animals that live there and lets them go behind him. */
export class Settlers {
  readonly #ctx: GameContext;
  readonly #roster: Roster;
  readonly #picture: Picture;
  readonly #homes = new Map<string, Home>();
  readonly #terrain: Terrain;
  readonly #squares: Array<{ x: number; z: number; birds: number; spread: number; animals: Creature[] | null }>;
  /** Animals that were hurt here do not come back. */
  readonly #left = new Set<string>();
  #next = 0;
  /** Seconds during which animals may appear before the eyes: after a jump across the city there is a black screen. */
  #grace = 2;
  #last: Point3 | null = null;
  #pod: Creature[] = [];
  #podWait = 60;
  limit = 250;
  /** What the streets may fill: the limit without the flock of a square ahead. */
  #room = 250;

  constructor(ctx: GameContext, roster: Roster, picture: Picture) {
    this.#ctx = ctx;
    this.#roster = roster;
    this.#picture = picture;
    const world = ctx.services.get('world');
    this.#terrain = {
      ground: (x, z) => world.groundAt(x, z).id,
      walk: (x, z) => (world.isInsideBuilding(x, z) ? 0 : world.groundAt(x, z).walk),
      water: (x, z) => world.isWater(x, z),
      density: (x, z) => densityOf(world.districtAt(x, z)?.life?.animals),
    };
    this.#squares = SQUARES.map((s) => ({ ...world.toLocal(s.at), birds: s.birds, spread: s.spread, animals: null }));
  }

  update(dt: number, at: Readonly<Point3>): void {
    const world = this.#ctx.services.get('world');
    if (this.#last && Math.hypot(at.x - this.#last.x, at.z - this.#last.z) > 60) this.#grace = 2;
    this.#last = { x: at.x, y: at.y, z: at.z };
    this.#grace -= dt;
    this.#room = this.limit;
    for (const s of this.#squares) if (!s.animals && Math.hypot(s.x - at.x, s.z - at.z) < AHEAD) this.#room -= this.#flockOf(s.birds);
    const reach = Math.ceil(RANGE.birds / CELL), side = reach * 2 + 1, cx = Math.floor(at.x / CELL), cz = Math.floor(at.z / CELL), pace = this.#grace > 0 ? side * side : PACE;
    for (let i = 0; i < pace; i++) {
      this.#next = (this.#next + 1) % (side * side);
      // From the middle outwards, so that the limit leaves out the farthest.
      const [dx, dz] = spiral(this.#next);
      const x = cx + dx, z = cz + dz, mx = (x + 0.5) * CELL, mz = (z + 0.5) * CELL, d = Math.hypot(mx - at.x, mz - at.z);
      if (d > RANGE.birds || !world.isReady(mx, mz, 1)) continue;
      const key = `${x},${z}`;
      let home = this.#homes.get(key);
      if (!home) this.#homes.set(key, (home = { plan: planCell(x, z, this.#terrain), animals: {}, x: mx, z: mz }));
      for (const kind of KINDS) if (!home.animals[kind] && d < RANGE[kind]) this.#fill(home, kind, key);
    }
    for (const [key, h] of this.#homes) {
      const d = Math.hypot(h.x - at.x, h.z - at.z);
      for (const kind of KINDS) {
        const list = h.animals[kind];
        if (!list || d < RANGE[kind] * 1.25) continue;
        this.#release(list);
        delete h.animals[kind];
      }
      if (d > RANGE.birds * 1.4) this.#homes.delete(key);
    }
    for (const s of this.#squares) {
      const d = Math.hypot(s.x - at.x, s.z - at.z);
      if (!s.animals && d < SQUARE && this.#roster.list.length + this.#flockOf(s.birds) <= this.limit && world.isReady(s.x, s.z, 1) && this.#hidden('pigeon', s.x, s.z, s.spread, d)) s.animals = this.#roster.spawnFlock({ x: s.x, y: world.surfaceHeight(s.x, s.z), z: s.z }, this.#flockOf(s.birds), s.spread, 9000 + s.birds);
      else if (s.animals && d > 230) {
        this.#release(s.animals);
        s.animals = null;
      }
    }
    this.#visitors(dt, at);
  }

  /** On weaker machines the flocks are smaller. */
  #flockOf(birds: number): number {
    return Math.min(birds, Math.round(this.limit * 0.6));
  }

  #hidden(species: keyof typeof NOTICED, x: number, z: number, size: number, distance: number): boolean {
    if (this.#grace > 0 || distance > NOTICED[species]) return true;
    const y = this.#ctx.services.get('world').surfaceHeight(x, z);
    return !this.#picture.sees(this.#ctx.services.get('render').camera, x, y + (species === 'gull' || species === 'crow' ? 15 : 0.5), z, species === 'gull' || species === 'crow' ? 45 : size, NOTICED[species]);
  }

  #fill(home: Home, kind: Kind, key: string): void {
    const { plan } = home, world = this.#ctx.services.get('world'), at = this.#last!;
    if (kind === 'flock') {
      const f = plan.flock;
      if (!f) home.animals.flock = [];
      // The famous squares have their own.
      else if (this.#squares.some((s) => Math.hypot(s.x - f.x, s.z - f.z) < 70)) home.animals.flock = [];
      else if (this.#roster.list.length + f.count <= this.#room && this.#hidden('pigeon', f.x, f.z, f.spread, Math.hypot(f.x - at.x, f.z - at.z))) home.animals.flock = this.#roster.spawnFlock({ x: f.x, y: world.surfaceHeight(f.x, f.z), z: f.z }, f.count, f.spread, f.seed);
      return;
    }
    const residents = plan[kind];
    if (this.#roster.list.length + residents.length > this.#room) return;
    for (const r of residents) if (!this.#hidden(r.species, r.x, r.z, 1, Math.hypot(r.x - at.x, r.z - at.z))) return;
    home.animals[kind] = residents.filter((r) => !this.#left.has(`${key}:${r.seed}`)).map((r) => this.#roster.spawn(r.species, [r.x, world.surfaceHeight(r.x, r.z), r.z], { seed: r.seed }));
  }

  #release(list: readonly Creature[]): void {
    for (const c of list) this.#roster.despawn(c);
  }

  /** Remembers that an animal was hurt, so its place stays empty. */
  forget(c: Creature): void {
    for (const [key, h] of this.#homes) {
      for (const kind of ['street', 'birds'] as const) {
        const i = h.animals[kind]?.indexOf(c) ?? -1;
        if (i < 0) continue;
        const r = h.plan[kind].find((p) => p.species === c.species && Math.hypot(p.x - c.home.x, p.z - c.home.z) < 2);
        if (r) this.#left.add(`${key}:${r.seed}`);
      }
    }
  }

  /** Now and then dolphins, somewhere on open water between the shores. */
  #visitors(dt: number, at: Readonly<Point3>): void {
    if (this.#pod.length) {
      const p = this.#pod[0]!.position;
      if (Math.hypot(p.x - at.x, p.z - at.z) > 700) {
        this.#release(this.#pod);
        this.#pod = [];
      }
      return;
    }
    if ((this.#podWait -= dt) > 0) return;
    this.#podWait = 20;
    const minute = Math.floor(this.#ctx.time.elapsed / 20);
    if (hash2(Math.floor(at.x / 500), Math.floor(at.z / 500), minute) < 1 / (DOLPHINS * 3)) this.dolphins(at);
  }

  /** Looks for deep water and sends a pod past. False when there is none near. */
  dolphins(at: Readonly<Point3>): boolean {
    const { services } = this.#ctx, world = services.get('world'), rng = this.#ctx.rng(`dolphins:${Math.floor(this.#ctx.time.elapsed)}`);
    if (this.#pod.length) return false;
    for (let i = 0; i < 24; i++) {
      const a = rng.range(-Math.PI, Math.PI), r = rng.range(110, 320), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      if (![0, 1, 2, 3, 4, 5].every((k) => world.isWater(x + Math.cos(k * 1.05) * 60, z + Math.sin(k * 1.05) * 60)) || world.waterDepth(x, z) < 6) continue;
      const vfx = services.tryGet('vfx'), audio = services.tryGet('audio'), spot = { x: 0, y: 0, z: 0 };
      this.#pod = this.#roster.spawnPod({ x, y: 0, z }, rng.int(2, 5), Math.atan2(x - at.x, z - at.z) + rng.range(1.2, 1.9) * (rng.chance(0.5) ? 1 : -1), rng.int(1, 1e9), (px, py, pz, strength) => {
        Object.assign(spot, { x: px, y: py, z: pz });
        vfx?.burst('splash', spot, { scale: 1.2 * strength });
        audio?.play('body.splash', { position: spot, volume: strength });
      });
      return true;
    }
    return false;
  }

  get homes(): number {
    return this.#homes.size;
  }
}

/** Cell number n on a square spiral around (0, 0). */
export function spiral(n: number): [number, number] {
  if (n === 0) return [0, 0];
  const ring = Math.ceil((Math.sqrt(n + 1) - 1) / 2), side = ring * 2, i = n - (side - 1) ** 2, leg = Math.floor(i / side), k = i % side;
  return leg === 0 ? [ring, -ring + 1 + k] : leg === 1 ? [ring - 1 - k, ring] : leg === 2 ? [-ring, ring - 1 - k] : [-ring + 1 + k, -ring];
}
