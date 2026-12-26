import type { DamageInfo, EntityService, Point3, Vec3 } from '@contracts';
import type { Animal, AnimalKind, AnimalService } from '@contracts/ext/animals.ts';
import { SeededRng } from '@core';
import { catBrain, nap, settleCat } from '../brains/cat.ts';
import { dogBrain, settleDog } from '../brains/dog.ts';
import { dolphinBrain, settleDolphin, steerPod, type Pod } from '../brains/dolphin.ts';
import { gullBrain, settleGull, takeOff } from '../brains/gull.ts';
import { Flock, pigeonBrain, settlePigeon } from '../brains/pigeon.ts';
import { Creature } from './creature.ts';
import { bites } from './food.ts';
import { escape, GAITS, halt } from './moving.ts';
import type { Morsel, Surroundings } from './surroundings.ts';

/** Seconds a hurt animal is still to be seen running. */
const GONE = 7;

/** Every living animal, its brain and the groups it belongs to. */
export class Roster implements AnimalService {
  readonly #all = new Set<Creature>();
  readonly #entities: EntityService | undefined;
  #turn = 0;
  readonly #world: Surroundings;
  readonly #harmed: (c: Creature, info: DamageInfo) => void;
  readonly #flocks = new Map<Creature, Flock>();
  readonly #groups = new Set<Flock>();
  readonly #pods = new Map<Creature, Pod>();
  readonly #podList = new Set<Pod>();
  readonly #dying = new Map<Creature, number>();
  /** The same animals as `all`, for loops without an iterator. */
  readonly list: Creature[] = [];
  #seeds = 0;

  readonly #food: Morsel[];

  constructor(world: Surroundings & { food: Morsel[] }, entities: EntityService | undefined, harmed: (c: Creature, info: DamageInfo) => void) {
    this.#world = world;
    this.#food = world.food;
    this.#entities = entities;
    this.#harmed = harmed;
  }

  get all(): ReadonlySet<Creature> {
    return this.#all;
  }

  get flocks(): ReadonlySet<Flock> {
    return this.#groups;
  }

  spawn(species: AnimalKind, position: Vec3, opts: { seed?: number; persistent?: boolean; house?: boolean } = {}): Creature {
    const c = this.#make(species, { x: position[0], y: position[1], z: position[2] }, opts.seed ?? ++this.#seeds * 7919, opts.persistent, opts.house);
    switch (species) {
      case 'cat': if (c.house) nap(c); else settleCat(c, this.#world); break;
      case 'dog': settleDog(c, this.#world); break;
      case 'gull': case 'crow': settleGull(c, this.#world); break;
      case 'pigeon': this.#join(c, this.#flockNear(c)); break;
      case 'dolphin': this.#swim([c], c.rng.range(-3, 3), () => {}); break;
      case 'horse': c.play('stand'); break;
    }
    return c;
  }

  /** Pigeons that belong together. */
  spawnFlock(at: Point3, count: number, spread: number, seed: number): Creature[] {
    const flock = new Flock(at, spread, new SeededRng(seed));
    return Array.from({ length: count }, (_, i) => {
      const c = this.#make('pigeon', at, seed + i * 31);
      this.#join(c, flock);
      return c;
    });
  }

  spawnPod(at: Point3, count: number, heading: number, seed: number, splash: Pod['splash']): Creature[] {
    const pod = Array.from({ length: count }, (_, i) => this.#make('dolphin', { x: at.x + (i % 2) * 2, y: at.y, z: at.z + i * 2 }, seed + i * 17));
    this.#swim(pod, heading, splash);
    return pod;
  }

  #make(species: AnimalKind, at: Point3, seed: number, persistent = false, house = false): Creature {
    const c = new Creature(species, at, seed, { persistent, house, harm: (who, info) => this.#hurt(who, info) });
    this.#entities?.add(c);
    this.#all.add(c);
    this.list.push(c);
    return c;
  }

  #flockNear(c: Creature): Flock {
    for (const f of this.#groups) if (Math.hypot(f.centre.x - c.position.x, f.centre.z - c.position.z) < f.spread + 5) return f;
    return new Flock(c.position, 3, new SeededRng(c.rng.int(1, 1e9)));
  }

  #join(c: Creature, flock: Flock): void {
    this.#groups.add(flock);
    flock.birds.push(c);
    this.#flocks.set(c, flock);
    settlePigeon(c, this.#world, flock);
    if (flock.airborne) c.enter('flee', 0.2);
  }

  #swim(members: Creature[], heading: number, splash: Pod['splash']): void {
    const p = members[0]!.position, pod: Pod = { x: p.x, z: p.z, heading, until: 0, splash };
    this.#podList.add(pod);
    for (const c of members) {
      this.#pods.set(c, pod);
      settleDolphin(c, this.#world, pod);
    }
  }

  despawn(animal: Animal): void {
    const c = animal as Creature;
    if (!this.#all.delete(c)) return;
    c.leavePerch();
    c.alive = false;
    this.list.splice(this.list.indexOf(c), 1);
    this.#dying.delete(c);
    this.#entities?.remove(c);
    const flock = this.#flocks.get(c), pod = this.#pods.get(c);
    if (flock) {
      flock.birds.splice(flock.birds.indexOf(c), 1);
      if (!flock.birds.length) this.#groups.delete(flock);
      this.#flocks.delete(c);
    }
    this.#pods.delete(c);
    if (pod && ![...this.#pods.values()].includes(pod)) this.#podList.delete(pod);
  }

  feed(at: Vec3, item: string): void {
    const w = this.#world, [x, y, z] = at, flying = y > w.ground(x, z, y + 0.3) + 0.6;
    if (this.#food.length > 24) this.#food.shift();
    this.#food.push({ x, y, z, item, flying, left: flying ? 1 : bites(item), until: w.now + (flying ? 4 : 45) });
    // The first piece tells every gull around where to be for the next one.
    for (const c of this.list) if (c.species === 'gull' && Math.hypot(c.position.x - x, c.position.z - z) < 80) c.think = Math.min(c.think, 0.1);
  }

  scare(at: Vec3, radius: number): void {
    this.startle({ x: at[0], y: at[1], z: at[2] }, radius);
  }

  startle(at: Readonly<Point3>, radius: number): void {
    const w = this.#world;
    for (const f of this.#groups) if (f.birds.some((b) => Math.hypot(b.position.x - at.x, b.position.z - at.z) < radius)) f.alarm(at.x, at.z, w.now);
    for (const c of this.list) {
      if (Math.hypot(c.position.x - at.x, c.position.y - at.y, c.position.z - at.z) > radius) continue;
      if (c.species === 'gull' || c.species === 'crow') {
        if (c.mode !== 'fly' && c.mode !== 'escort' && c.mode !== 'dive') takeOff(c, w, at.x, at.z);
      } else if (c.species === 'cat' || c.species === 'dog') this.#bolt(c, at, 14, 4);
    }
  }

  /** Runs, from wherever it is. A cat on a wall first has to come down; its brain does that. */
  #bolt(c: Creature, at: Readonly<Point3>, metres: number, seconds: number): void {
    const w = this.#world;
    c.shut = false;
    c.watching = null;
    c.jump = null;
    if (c.perch !== null) {
      c.leavePerch();
      c.position.y = w.ground(c.position.x, c.position.z, c.position.y);
    }
    escape(c, w, at.x, at.z, metres);
    c.pace = GAITS[c.species as 'cat'].run * c.scale;
    c.enter('flee', seconds);
  }

  #hurt(c: Creature, info: DamageInfo): void {
    if (this.#dying.has(c) || info.amount <= 0) return;
    this.#dying.set(c, GONE);
    c.friend = 0;
    const from = info.point ? { x: info.point[0], y: info.point[1], z: info.point[2] } : info.source?.position ?? c.position;
    this.#world.voice(c, c.species === 'dog' ? 'animal.dog' : c.species === 'cat' ? 'animal.cat' : c.species === 'pigeon' ? 'animal.pigeon-wings' : 'animal.gull', 1);
    if (c.def.family === 'beast' && c.species !== 'dolphin' && c.species !== 'horse') this.#bolt(c, from, 40, GONE);
    this.startle(from, 9);
    this.#harmed(c, info);
  }

  update(frame: number): void {
    const w = this.#world;
    this.#turn++;
    for (const f of this.#groups) f.update(frame, w);
    for (const p of this.#podList) steerPod(p, frame, w);
    const player = w.player?.position;
    for (let i = 0; i < this.list.length; i++) {
      const c = this.list[i]!;
      if (player) c.distance = Math.hypot(c.position.x - player.x, c.position.z - player.z);
      // Beyond 35 m every second picture is enough, beyond 90 m every fourth; long pictures are not put off any further.
      const rest = frame > 0.03 || c.distance < 35 ? 0 : c.distance < 90 ? 1 : 3, dt = (c.owed += frame);
      if ((this.#turn + i) & rest) continue;
      c.owed = 0;
      switch (c.species) {
        case 'cat': catBrain(c, dt, w); break;
        case 'dog': dogBrain(c, dt, w); break;
        case 'gull': case 'crow': gullBrain(c, dt, w); break;
        case 'pigeon': pigeonBrain(c, dt, w, this.#flocks.get(c)!); break;
        case 'dolphin': {
          const pod = this.#pods.get(c)!;
          dolphinBrain(c, dt, w, pod, c.trust * 4);
          break;
        }
        case 'horse': halt(c); break;
      }
      c.advance(dt);
    }
    for (const [c, left] of this.#dying) {
      if (left - frame <= 0) this.despawn(c);
      else this.#dying.set(c, left - frame);
    }
  }

  clear(): void {
    for (const c of [...this.#all]) this.despawn(c);
  }
}
