import type { DamageInfo, EntityRef, GameContext, PhysicsLayer, Point3, RayHit, Vec3, Vehicle, WeaponDef } from '@contracts';
import type { Shot } from '@contracts/ext/combat.ts';
import '@contracts/ext/audio.ts';
import type { Tyres } from '../tyres.ts';
import { damageAt, PART, partOf, scatter, zoneOf } from './ballistics.ts';
import { bodyHit, occupantHit } from './bodies.ts';
import type { Tracers } from './tracers.ts';

/** People are found by calculation, see `bodies.ts`. */
const SOLID: readonly PhysicsLayer[] = ['terrain', 'static', 'vehicle', 'prop', 'tunnel'];
const SOUND: Readonly<Record<string, string>> = { grass: 'impact.dirt', sand: 'impact.dirt', dirt: 'impact.dirt', wood: 'impact.wood', metal: 'impact.metal', rail: 'impact.metal' };

export type Harm = (entity: EntityRef, info: DamageInfo, by: EntityRef | null, weapon: string) => void;
interface Sum { amount: number; push: Point3; point: Vec3 }

/** One pull of the trigger, from the muzzle to the hole in the wall. */
export class Gunshot {
  readonly #ctx: GameContext;
  readonly #harm: Harm;
  readonly #tyres: Tyres;
  readonly #tracers: Tracers | null;
  readonly #rng;
  readonly #dir = { x: 0, y: 0, z: 0 };
  readonly #sums = new Map<EntityRef, Sum>();
  #quietTill = 0;

  constructor(ctx: GameContext, harm: Harm, tyres: Tyres, tracers: Tracers | null) {
    this.#ctx = ctx;
    this.#harm = harm;
    this.#tyres = tyres;
    this.#tracers = tracers;
    this.#rng = ctx.rng('combat/spread');
  }

  fire({ who, from, at, scale = 1, spread }: Shot, def: WeaponDef, own: Vehicle | null): void {
    const { services, events } = this.#ctx, o = { x: from[0], y: from[1], z: from[2] }, l = Math.hypot(at[0] - o.x, at[1] - o.y, at[2] - o.z) || 1;
    const line = { x: (at[0] - o.x) / l, y: (at[1] - o.y) / l, z: (at[2] - o.z) / l }, vfx = services.tryGet('vfx');
    vfx?.burst('muzzle', o, { direction: line, scale: def.kind === 'shotgun' || def.kind === 'rifle' ? 1.3 : 0.9 });
    services.tryGet('audio')?.play(`weapon.${def.kind}`, { position: o, rate: def.recoil && def.recoil > 2 && def.kind === 'pistol' ? 0.86 : 1 });
    if (def.kind !== 'launcher') this.#tracers?.shell(o, who.yaw, who.position.y);
    this.#sums.clear();
    for (let i = 0; i < (def.pellets ?? 1); i++) {
      scatter(line, spread ?? def.spread, this.#rng.next(), this.#rng.next(), this.#dir);
      this.#fly(o, this.#dir, def, who, own, i < 3);
    }
    for (const [entity, { amount, push, point }] of this.#sums) this.#harm(entity, { amount: amount * scale, type: 'bullet', point, impulse: [push.x, push.y, push.z] }, who, def.id);
    events.emit('combat:shot', { who, weapon: def, from });
    // Everybody runs, but not anew with every bullet of a burst.
    const now = this.#ctx.time.elapsed;
    if (now > this.#quietTill) {
      this.#quietTill = now + 0.8;
      services.tryGet('npcs')?.panic(o, 45, who);
    }
  }

  #fly(o: Point3, d: Point3, def: WeaponDef, who: EntityRef, own: Vehicle | null, seen: boolean): void {
    const { services } = this.#ctx, vfx = services.tryGet('vfx'), world = services.tryGet('world'), reach = def.range * 1.5;
    const wall = services.get('physics').raycast(o, d, reach, { layers: SOLID, ignore: own ?? who });
    const body = bodyHit(this.#ctx, o, d, wall?.distance ?? reach, who);
    let far = body?.distance ?? wall?.distance ?? reach;
    // The sea has no collider.
    const sea = d.y < -1e-3 ? -o.y / d.y : Infinity, wet = sea > 0 && sea < far && world?.isWater(o.x + d.x * sea, o.z + d.z * sea);
    if (wet) far = sea;
    if (seen) this.#tracers?.show(o, d, far);
    const p = { x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far };
    if (wet) {
      vfx?.burst('splash', p, { scale: 0.22 });
      this.#sound('impact.water', p);
    } else if (body) this.#flesh(body.entity, damageAt(def, far, body.entity.kind === 'animal' ? 'body' : zoneOf(body.share)), d, p, def);
    else if (wall) this.#hit(wall, o, d, p, def, who);
  }

  #flesh(e: EntityRef, amount: number, d: Point3, p: Point3, def: WeaponDef): void {
    this.#add(e, amount, d, p, amount * (def.pellets ? 2.9 : 2.2));
    this.#ctx.services.tryGet('vfx')?.burst('blood', p, { direction: { x: d.x * 0.5, y: 0.35, z: d.z * 0.5 }, scale: 0.35 });
    this.#sound('impact.body', p);
  }

  #add(e: EntityRef, amount: number, d: Point3, p: Point3, push: number): void {
    const s = this.#sums.get(e) ?? { amount: 0, push: { x: 0, y: 0, z: 0 }, point: [p.x, p.y, p.z] };
    s.amount += amount;
    s.push.x += d.x * push;
    s.push.y += d.y * push * 0.3;
    s.push.z += d.z * push;
    this.#sums.set(e, s);
  }

  #hit(wall: RayHit, o: Point3, d: Point3, p: Point3, def: WeaponDef, who: EntityRef): void {
    const { services } = this.#ctx, vfx = services.tryGet('vfx'), e = wall.entity, n = { x: wall.normal[0], y: wall.normal[1], z: wall.normal[2] }, amount = damageAt(def, wall.distance);
    if (e?.kind === 'vehicle') return this.#metal(e as Vehicle, o, d, p, n, amount, who);
    vfx?.decal('bullet', p, n, def.kind === 'rifle' ? 0.11 : 0.08);
    const surface = Math.abs(n.y) > 0.6 ? (services.tryGet('world')?.surfaceType(p.x, p.z) ?? 'concrete') : 'concrete', sound = SOUND[surface] ?? 'impact.stone';
    vfx?.burst(sound === 'impact.metal' ? 'sparks' : 'dust', p, { direction: n, scale: 0.35 });
    this.#sound(sound, p);
    if (e?.damage) this.#add(e, amount, d, p, def.damage * 1.5);
    const loose = wall.collider.parent();
    if (loose?.isDynamic()) loose.applyImpulseAtPoint({ x: d.x * 6, y: 2, z: d.z * 6 }, p, true);
  }

  #metal(v: Vehicle, o: Point3, d: Point3, p: Point3, n: Point3, amount: number, who: EntityRef): void {
    const c = Math.cos(v.yaw), s = Math.sin(v.yaw), dx = p.x - v.position.x, dz = p.z - v.position.z, vfx = this.#ctx.services.tryGet('vfx');
    const part = partOf(v.def, dx * c - dz * s, p.y - v.position.y, dx * s + dz * c), armoured = v.def.tags?.includes('armoured');
    if (part.kind === 'tyre' && !armoured) {
      this.#tyres.burst(v, part.wheel);
      this.#tyres.blame(v, who);
    } else if (part.kind === 'window' && !armoured) {
      vfx?.burst('glass', p, { direction: n, scale: 0.5 });
      this.#sound('impact.glass', p);
      const inside = occupantHit(v, o, d, who);
      if (inside) this.#add(inside, amount * 0.8, d, p, 20);
    } else {
      vfx?.burst('sparks', p, { direction: n, scale: 0.45 });
      vfx?.decal('bullet', p, n, 0.06);
      this.#sound('impact.metal', p);
      if (part.kind === 'engine') vfx?.burst('steam', p, { scale: 0.4 });
    }
    this.#add(v, amount * PART[part.kind] * (armoured ? 0.12 : 1), d, p, 10);
  }

  #sound(id: string, position: Point3): void {
    this.#ctx.services.tryGet('audio')?.play(id, { position });
  }
}
