import type { CharacterHandle, CharacterLook, DamageInfo, EntityKind, EntityRef, GameContext, Point3, Vehicle } from '@contracts';

/** A person at the wheel. Light: a figure without a brain, until somebody pulls it out of the car. */
export class Motorist implements EntityRef {
  id = 0;
  readonly kind: EntityKind = 'npc';
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  readonly radius = 0.35;
  readonly tags = new Set(['driver']);
  readonly archetype: string;
  readonly look: CharacterLook;
  /** `vehicles` moves it with the seat. */
  readonly handle: CharacterHandle;
  /** 0 = runs away, 1 = fights back. */
  readonly courage: number;
  alive = true;

  constructor(archetype: string, look: CharacterLook, handle: CharacterHandle, courage: number) {
    this.archetype = archetype;
    this.look = look;
    this.handle = handle;
    this.courage = courage;
  }

  get position(): Readonly<Point3> {
    return this.handle.position;
  }
  get yaw(): number {
    return this.handle.yaw;
  }
  damage(_: DamageInfo): void {
    // The bodywork takes it; whoever is thrown out becomes a real person.
  }
  dispose(): void {
    if (!this.alive) return;
    this.alive = false;
    this.handle.dispose();
  }
}

/** Puts people into cars and out of them again. */
export class Motorists {
  readonly #ctx: GameContext;
  readonly #sitting = new Map<Vehicle, Motorist>();
  /** Pulled out while nobody provides people with a brain: they run until they are out of sight. */
  readonly #running: Array<{ who: Motorist; left: number; dx: number; dz: number }> = [];

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  of(vehicle: Vehicle): Motorist | null {
    return this.#sitting.get(vehicle) ?? null;
  }

  seat(vehicle: Vehicle, archetype?: string): Motorist | null {
    const { services } = this.#ctx, characters = services.tryGet('characters'), wheel = vehicle.def.seats.find(isWheel);
    if (!characters || !wheel || vehicle.driver) return null;
    const rng = this.#ctx.rng(`driver/${vehicle.id}`), known = characters.archetypes, id = archetype && known.has(archetype) ? archetype : pickArchetype(known.keys(), rng.next());
    if (!id) return null;
    const look = characters.randomLook(id, rng.int(1, 1e6));
    if (vehicle.def.kind === 'bike') look.hat = { style: 'helmet', color: rng.pick(['#c8252b', '#1f2226', '#e8e6df', '#e07b1a', '#1f5fae']) };
    const handle = characters.create(look, { detail: 'crowd' }), who = new Motorist(id, look, handle, rng.next());
    if (!services.get('vehicles').enter(who, vehicle, wheel.id)) {
      handle.dispose();
      return null;
    }
    this.#sitting.set(vehicle, who);
    return who;
  }

  /** The vehicle goes, and the figure with it. */
  drop(vehicle: Vehicle): void {
    this.#sitting.get(vehicle)?.dispose();
    this.#sitting.delete(vehicle);
  }

  /** Somebody else sits down at the wheel, or the driver has had enough. */
  out(vehicle: Vehicle, enemy: EntityRef | null): void {
    const who = this.#sitting.get(vehicle);
    if (!who) return;
    this.#sitting.delete(vehicle);
    const npcs = this.#ctx.services.tryGet('npcs'), { x, y, z } = who.position, angry = who.courage > 0.62 && enemy !== null;
    if (npcs) {
      const npc = npcs.spawn({ archetype: who.archetype, position: [x, y, z], yaw: who.yaw, look: who.look });
      npc.say(this.#ctx.rng(`out/${vehicle.id}`).pick(angry ? ANGRY : SCARED), 3);
      if (enemy) npc.command(angry ? { type: 'attack', target: enemy } : { type: 'flee', from: [enemy.position.x, enemy.position.y, enemy.position.z] });
      who.dispose();
      return;
    }
    const from = enemy?.position ?? vehicle.position, dx = x - from.x, dz = z - from.z, l = Math.hypot(dx, dz) || 1;
    who.handle.play('flee');
    who.handle.yaw = Math.atan2(-dx, -dz);
    this.#running.push({ who, left: 14, dx: dx / l, dz: dz / l });
  }

  update(dt: number): void {
    const world = this.#ctx.services.tryGet('world');
    for (let i = this.#running.length - 1; i >= 0; i--) {
      const r = this.#running[i], p = r.who.handle.position;
      p.x += r.dx * 4.2 * dt;
      p.z += r.dz * 4.2 * dt;
      p.y = world?.surfaceHeight(p.x, p.z, p.y + 1) ?? p.y;
      if ((r.left -= dt) > 0) continue;
      r.who.dispose();
      this.#running.splice(i, 1);
    }
  }

  /** Far away nobody sees who drives, except on two wheels. */
  show(vehicle: Vehicle, distance: number): void {
    const who = this.#sitting.get(vehicle);
    if (!who) return;
    const { handle } = who;
    handle.visible = distance < (vehicle.def.kind === 'bike' ? 220 : 80);
    if (!handle.visible) return;
    // `vehicles` seats people after `characters` has drawn them, one frame late: at 60 km/h the driver would sit in the boot.
    const wheel = vehicle.def.seats.find(isWheel), at = wheel && vehicle.seatAt?.(wheel.id);
    if (!at) return;
    [handle.position.x, handle.position.y, handle.position.z] = at.position;
    handle.yaw = at.yaw;
  }

  dispose(): void {
    for (const who of this.#sitting.values()) who.dispose();
    for (const r of this.#running) r.who.dispose();
    this.#sitting.clear();
    this.#running.length = 0;
  }
}

const isWheel = (s: { role: string }): boolean => s.role === 'driver';

/** Anybody may drive but policemen, sellers and children. */
function pickArchetype(ids: Iterable<string>, dice: number): string | null {
  const list = [...ids], good = list.filter((id) => /driver|local|student|business|worker|courier/.test(id)), from = good.length ? good : list;
  return from[Math.floor(dice * from.length)] ?? null;
}

const ANGRY = [
  { tr: 'Ne yapıyorsun lan sen!', en: 'What do you think you are doing!' }, { tr: 'Gel buraya, gel!', en: 'Come here, you!' }, { tr: 'Arabamı bırak!', en: 'Get out of my car!' },
];
const SCARED = [
  { tr: 'Tamam abi, al senin olsun!', en: 'All right, take it, it is yours!' }, { tr: 'İmdat! Arabamı çaldılar!', en: 'Help! They stole my car!' }, { tr: 'Polis! Polis yok mu!', en: 'Police! Somebody call the police!' },
];
