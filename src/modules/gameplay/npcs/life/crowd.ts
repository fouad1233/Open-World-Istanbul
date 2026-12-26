import type { CharacterArchetype, DamageInfo, EntityRef, GameContext, LocalText, NpcCommand, NpcService, NpcSpawn, Point3, Vec3 } from '@contracts';
import '@contracts/ext/npcs.ts';
import { hash32 } from '@core';
import { CrowdHash } from '../body/crowd-hash.ts';
import { advance, steer } from '../body/movement.ts';
import { Person, type Voice } from '../body/person.ts';
import { sense } from '../mind/senses.ts';
import type { Street } from '../mind/street.ts';
import { start } from '../mind/task.ts';
import { Station } from '../mind/tasks/act.ts';
import { Down, Fight, Flee, frighten } from '../mind/tasks/danger.ts';
import { Ordered } from '../mind/tasks/ordered.ts';
import { carryOn } from '../mind/tasks/walk.ts';
import type { Cast } from './cast.ts';

/** Everybody who is out. Moves them, lets them think, takes orders and blows. */
export class Crowd implements NpcService, Voice {
  readonly all = new Set<Person>();
  readonly list: Person[] = [];
  readonly hash = new CrowdHash();
  readonly #ctx: GameContext;
  readonly #cast: Cast;
  #turn = 0;
  readonly #gone: Person[] = [];
  /** Alarms that spread: sound takes a moment, courage too. */
  readonly #alarms: Array<{ p: Person; at: Vec3; strength: number; about: 'weapon' | 'assault' | 'panic'; in: number }> = [];
  street!: Street;
  /** Shows words over a head. */
  bubble: (who: Person, text: LocalText, seconds: number) => void = () => {};
  onGone: (p: Person) => void = () => {};
  #count = 0;

  constructor(ctx: GameContext, cast: Cast) {
    this.#ctx = ctx;
    this.#cast = cast;
  }

  /* ---------------------------------------------------------------- service */

  spawn(spawn: NpcSpawn): Person {
    const seed = hash32(`${spawn.archetype}:${Math.round(spawn.position[0] * 10)}:${Math.round(spawn.position[2] * 10)}:${spawn.activity ? 0 : this.#count}`);
    const kin = this.#cast.kin(spawn.archetype), p = this.add(kin, spawn.position, spawn.yaw ?? 0, seed, { tags: [...(spawn.archetype === kin.id ? [] : [spawn.archetype]), ...(spawn.tags ?? [])], look: spawn.look });
    p.persistent = spawn.persistent ?? false;
    if (spawn.activity) this.#station(p, spawn.activity, spawn.position, spawn.yaw ?? 0, !this.street.map.free(spawn.position[0], spawn.position[2]) || spawn.persistent === true);
    return p;
  }

  #station(p: Person, activity: string, position: Vec3, yaw: number, exact: boolean): void {
    start(p, this.street, new Station(activity, { position, yaw, exact }, p.rng.next()));
  }

  /** The way everybody comes into the world. */
  add(kin: CharacterArchetype, [x, y, z]: Vec3, yaw: number, seed: number, opts: { tags?: readonly string[]; look?: NpcSpawn['look'] } = {}): Person {
    const characters = this.#ctx.services.get('characters'), look = opts.look ?? this.#cast.look(kin, seed, this.street), handle = characters.create(look, { detail: 'crowd' });
    this.#count++;
    Object.assign(handle.position, { x, y, z });
    handle.yaw = yaw;
    const p = new Person(kin, handle, seed, this, opts.tags);
    p.yaw = yaw;
    p.distance = 50;
    this.#cast.equip(p, this.street);
    this.#ctx.services.tryGet('entities')?.add(p);
    this.all.add(p);
    this.list.push(p);
    return p;
  }

  despawn(npc: EntityRef): void {
    const p = npc as Person;
    if (!this.all.delete(p)) return;
    p.task?.end?.(p, this.street);
    p.task = null;
    p.party?.leave(p);
    this.list.splice(this.list.indexOf(p), 1);
    this.#ctx.services.tryGet('entities')?.remove(p);
    this.onGone(p);
    p.handle.dispose();
  }

  /** At the end of the frame, so that nobody disappears while others look at them. */
  vanish(p: Person): void {
    if (!this.#gone.includes(p)) this.#gone.push(p);
  }

  /** The ground under these people changed: up onto the new floor, out of the new walls. */
  settle(inside: (x: number, z: number) => boolean): void {
    const { map } = this.street;
    for (const p of this.list) {
      const { position: o } = p;
      if (p.flying || p.fixed || !inside(o.x, o.z)) continue;
      const free = map.free(o.x, o.z) ? o : map.snap(o.x, o.z);
      if (!free) this.vanish(p);
      else {
        o.x = free.x;
        o.z = free.z;
        o.y = this.street.ground(o.x, o.z, o.y + 1.2);
      }
    }
  }

  panic(center: Point3, radius: number, cause?: EntityRef): void {
    const at: Vec3 = [center.x, center.y, center.z], about = cause?.kind === 'vehicle' ? 'panic' : cause?.kind === 'player' ? 'weapon' : 'panic';
    for (const p of this.list) {
      const d = p.far(center.x, center.z);
      if (d > radius * 1.6 || p === cause) continue;
      this.#alarms.push({ p, at, strength: Math.max(0.35, 1 - d / (radius * 1.6)), about, in: d / 60 + p.rng.range(0.05, 0.5) });
    }
  }

  witnesses(at: { x: number; z: number }, radius: number): readonly Person[] {
    return this.list.filter((p) => p.alive && p.far(at.x, at.z) < radius && (p.task?.rank ?? 0) < 4 && Math.cos(p.yaw - Math.atan2(p.position.x - at.x, p.position.z - at.z)) > -0.3);
  }

  /* ---------------------------------------------------------------- voice */

  say(who: Person, text: LocalText, seconds: number): void {
    who.spoke = this.street.now;
    this.bubble(who, text, seconds);
  }

  order(who: Person, command: NpcCommand | null): void {
    if (command) {
      if (who.task?.id === 'ordered') who.task.end?.(who, this.street), (who.task = null);
      start(who, this.street, new Ordered(command));
    } else if (who.task?.id === 'ordered') carryOn(who, this.street);
  }

  hurt(who: Person, info: DamageInfo): void {
    const { events, services } = this.#ctx, s = this.street, by = info.source, player = services.tryGet('player'), guilty = by !== undefined && (by.kind === 'player' || (by.kind === 'vehicle' && player?.vehicle?.id === by.id));
    who.health -= info.amount;
    events.emit('entity:damaged', { entity: who, info });
    const [ix, iy, iz] = info.impulse ?? [0, 0, 0], blow = Math.hypot(ix, iz) / 72, falls = info.type === 'collision' || info.type === 'explosion' || blow > 3.2 || who.health <= 0;
    const at: Vec3 = [who.position.x, who.position.y, who.position.z];
    if (who.health <= 0) {
      who.alive = false;
      who.later.length = 0;
      services.tryGet('entities')?.remove(who);
      events.emit('entity:died', { entity: who, info });
    }
    if (falls) {
      const k = Math.min(1, 11 / (blow || 1)) / 72;
      start(who, s, new Down(who.rng.range(2.4, 5.5), by?.position ?? null));
      who.velocity.x = ix * k;
      who.velocity.z = iz * k;
      who.velocity.y = Math.min(4.5, Math.max(iy / 72, blow * 0.28));
      who.flying = true;
      if (ix || iz) who.handle.yaw = who.yaw = Math.atan2(ix, iz);
      s.sound(who, 'impact.body', 0.9);
    } else {
      who.gesture('hit', true);
      const line = s.line(who, 'hurt');
      if (line) who.say(line, 2);
      if (by && guilty && who.kin.courage * who.rng.range(0.7, 1.3) > 0.45 && info.type === 'melee') start(who, s, new Fight(by));
      else if (by) start(who, s, new Flee([by.position.x, by.position.y, by.position.z], 14));
    }
    // Everybody has seen it.
    for (const p of this.list) {
      const d = p.far(at[0], at[2]);
      if (p === who || d > 24 || !p.alive || this.#alarms.length > 200) continue;
      this.#alarms.push({ p, at, strength: falls ? 0.6 : 0.3, about: guilty ? 'assault' : 'panic', in: 0.2 + d / 40 + p.rng.next() * 0.7 });
    }
  }

  /* ---------------------------------------------------------------- frame */

  update(dt: number, eye: Readonly<Point3>): void {
    const s = this.street, list = this.list;
    this.#turn++;
    this.hash.build(list);
    for (let i = this.#alarms.length - 1; i >= 0; i--) {
      const a = this.#alarms[i]!;
      if ((a.in -= dt) > 0) continue;
      this.#alarms.splice(i, 1);
      if (this.all.has(a.p)) frighten(a.p, s, a.at, a.strength, a.about);
    }
    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      p.sinceThought += dt;
      p.sinceSteer += dt;
      if ((p.thinkIn -= dt) <= 0) {
        const o = p.position, d = (p.distance = Math.hypot(o.x - eye.x, o.y - eye.y, o.z - eye.z)), gap = p.sinceThought;
        p.thinkIn = d < 40 ? 0.2 : d < 80 ? 0.45 : 0.9;
        p.sinceThought = 0;
        p.born += gap;
        if (p.alive) {
          p.fear = Math.max(0, p.fear - gap * 0.03);
          p.anger = Math.max(0, p.anger - gap * 0.02);
          if (p.wet !== s.rain > 0.15 && p.rng.chance(gap * 0.4)) this.#cast.shelter(p, !p.wet);
          if (d < 60) sense(p, s, gap);
        }
        if (!p.task) carryOn(p, s);
        else if (p.task.think(p, s, gap) && this.all.has(p)) carryOn(p, s);
      }
      if ((p.steerIn -= dt) <= 0) {
        p.steerIn = p.distance < 8 ? 0 : p.distance < 22 ? 0.03 : p.distance < 60 ? 0.07 : 0.2;
        steer(p, s, Math.min(0.3, p.sinceSteer));
        p.sinceSteer = 0;
      }
      // Beyond 45 m every second picture is enough, beyond 90 m every fourth; long pictures are not put off any further.
      p.owed += dt;
      if ((this.#turn + i) & (dt > 0.03 || p.distance < 45 ? 0 : p.distance < 90 ? 1 : 3)) continue;
      advance(p, s, p.owed);
      p.owed = 0;
    }
    for (const p of this.#gone) this.despawn(p);
    this.#gone.length = 0;
  }

  clear(): void {
    for (const p of [...this.list]) this.despawn(p);
  }
}
