import type { ContactEvent, DamageInfo, EntityRef, GameContext, Point3, Vec3 } from '@contracts';
import type { VehicleActor } from './actor.ts';
import { twoWheeled } from './body.ts';
import type { Crew } from './crew.ts';
import { BURNS, crashLoss, damageLoss, ridersHarm, runOverHarm, THROWN } from './damage.ts';
import { turn, unturn } from './quat.ts';

/** A blow in the frame of the vehicle, for whoever draws it. */
export interface Dent {
  at: Point3;
  /** Unit vector into the bodywork. */
  way: Point3;
  /** Change of speed, m/s. */
  force: number;
}

const BLAST_RADIUS = 9;
/** Damage points in the middle of the blast; people have 100. */
const BLAST = 220;
const ALIVE = new Set<EntityRef['kind']>(['player', 'npc', 'animal']);

/** Turns contacts into broken cars and hurt people. */
export class Crashes {
  onDent: (v: VehicleActor, dent: Dent) => void = () => {};
  readonly #ctx: GameContext;
  readonly #crew: Crew;
  readonly #blow: (v: VehicleActor) => void;
  /** Time of the last report per vehicle, and of the last harm per victim. */
  readonly #reported = new Map<number, number>();
  readonly #hurt = new Map<number, number>();
  /** Riders in the air: told one step after they lost their seat, so that they stand on their own feet again. */
  readonly #flying: Array<{ steps: number; vehicle: VehicleActor; who: EntityRef; velocity: Vec3 }> = [];
  readonly #dent: Dent = { at: { x: 0, y: 0, z: 0 }, way: { x: 0, y: 0, z: 0 }, force: 0 };
  readonly #p: Point3 = { x: 0, y: 0, z: 0 };

  constructor(ctx: GameContext, crew: Crew, blow: (v: VehicleActor) => void) {
    this.#ctx = ctx;
    this.#crew = crew;
    this.#blow = blow;
  }

  /** Before the forces of a step. */
  step(): void {
    for (let i = this.#flying.length - 1; i >= 0; i--) {
      const f = this.#flying[i]!;
      if (--f.steps > 0) continue;
      this.#flying.splice(i, 1);
      this.#ctx.events.emit('vehicle:thrown', { vehicle: f.vehicle, who: f.who, velocity: f.velocity });
    }
  }

  contact(c: ContactEvent, mine: (e: EntityRef | null) => VehicleActor | null): void {
    const a = mine(c.a), b = mine(c.b);
    if (a) this.#hit(a, c.b, c);
    if (b) this.#hit(b, c.a, c);
  }

  #hit(v: VehicleActor, other: EntityRef | null, { impulse, point }: ContactEvent): void {
    const now = this.#ctx.time.elapsed;
    if (other && ALIVE.has(other.kind)) {
      this.#runOver(v, other, impulse / 80, point);
      return;
    }
    // No blow changes a speed by more than twice the speed at which two things meet. What the solver reports beyond that comes from bodies that
    // were put inside each other, and nobody's car may explode because of that.
    const u = other?.velocity, closing = Math.hypot(v.velocity.x - (u?.x ?? 0), v.velocity.y - (u?.y ?? 0), v.velocity.z - (u?.z ?? 0));
    const dv = Math.min(60, impulse / v.def.physics.mass, 2 * closing + 1);
    const vfx = this.#ctx.services.tryGet('vfx'), speed = Math.hypot(v.velocity.x, v.velocity.z), fresh = now - (this.#reported.get(v.id) ?? -1) > 0.12;
    if (fresh && vfx && speed > 4) vfx.burst('sparks', this.#at(point), { scale: Math.min(1.6, 0.4 + dv * 0.1) });
    if (dv < 0.8) return;
    if (fresh) {
      this.#reported.set(v.id, now);
      this.#ctx.events.emit('vehicle:crash', { vehicle: v, other, impulse, point });
    }
    if (dv > 2.5) this.#bend(v, point, dv);
    if (v.wreck >= 0) return;
    v.health = Math.max(v.health - crashLoss(dv), this.#mercy(v, other) ? Math.min(v.health, BURNS + 60) : -Infinity);
    this.#shake(v, dv, other);
  }

  /** Traffic never burns from its own bumps, and nobody's standing car because traffic ran into it: only the player at speed breaks things for good. */
  #mercy(v: VehicleActor, other: EntityRef | null): boolean {
    const o = other?.kind === 'vehicle' ? (other as VehicleActor) : null, fault = (c: VehicleActor | null): boolean => c?.driver?.kind === 'player' && Math.hypot(c.velocity.x, c.velocity.z) > 3;
    return (v.tags.has('traffic') || !!o?.tags.has('traffic')) && !fault(v) && !fault(o);
  }

  /** What the blow does to the people inside. */
  #shake(v: VehicleActor, dv: number, other: EntityRef | null): void {
    if (!v.occupants.size) return;
    const open = twoWheeled(v.def), harm = ridersHarm(dv, open), { x, y, z } = v.velocity;
    for (const who of [...v.occupants.values()]) {
      if (open && dv > THROWN) {
        this.#crew.drop(who);
        this.#flying.push({ steps: 2, vehicle: v, who, velocity: [x * 0.75, Math.max(2, y + 1.5 + dv * 0.16), z * 0.75] });
      }
      if (harm > 1) who.damage?.({ amount: harm, type: 'collision', source: other ?? v });
    }
  }

  #bend(v: VehicleActor, point: Vec3, dv: number): void {
    const d = this.#dent, p = v.position, { length, width, height } = v.def.dimensions;
    unturn(v.turn, point[0] - p.x, point[1] - p.y, point[2] - p.z, d.at);
    // The face that was hit: the one the point sticks out of most.
    const [sx, sy, sz] = [Math.abs(d.at.x) / (width / 2), Math.abs(d.at.y - height / 2) / (height / 2) - 0.12, Math.abs(d.at.z) / (length / 2)];
    Object.assign(d.way, { x: 0, y: 0, z: 0 });
    if (sz >= sx && sz >= sy) d.way.z = -Math.sign(d.at.z);
    else if (sx >= sy) d.way.x = -Math.sign(d.at.x);
    else d.way.y = -Math.sign(d.at.y - height / 2);
    d.force = dv;
    this.onDent(v, d);
  }

  /** People without a body of their own: do they stand inside the moving bodywork? */
  sweep(v: VehicleActor, near: readonly EntityRef[]): void {
    const { x, y, z } = v.position, { length, width, height } = v.def.dimensions, u = v.velocity, p = this.#p, speed = Math.hypot(u.x, u.z);
    for (const e of near) {
      if (e.kind === 'player' || !e.alive || this.#crew.vehicleOf(e)) continue;
      unturn(v.turn, e.position.x - x, e.position.y - y, e.position.z - z, p);
      if (Math.abs(p.x) > width / 2 + 0.2 || Math.abs(p.z) > length / 2 + 0.25 || p.y > height || p.y < -1) continue;
      // Beside the wheels of a passing car nobody is run over; in front of it, everybody.
      const ahead = (e.position.x - x) * u.x + (e.position.z - z) * u.z > 0;
      if (ahead) this.#runOver(v, e, speed, [e.position.x, e.position.y + 0.8, e.position.z]);
    }
  }

  #runOver(v: VehicleActor, who: EntityRef, speed: number, point: Vec3): void {
    const now = this.#ctx.time.elapsed, last = this.#hurt.get(who.id);
    if (last !== undefined && now - last < 0.8) return;
    const amount = runOverHarm(speed) * (twoWheeled(v.def) ? 0.5 : 1);
    if (amount <= 0) return;
    this.#hurt.set(who.id, now);
    if (this.#hurt.size > 200) this.#hurt.clear();
    this.#ctx.events.emit('vehicle:crash', { vehicle: v, other: who, impulse: speed * 80, point });
    // The player listens to the contact itself.
    if (who.kind === 'player') return;
    const { x, y, z } = v.velocity, k = 80 * 0.8;
    who.damage?.({ amount, type: 'collision', source: v.driver ?? v, point, impulse: [x * k, (y + 1.5 + speed * 0.2) * k, z * k] });
    if (v.mode === 'dynamic') v.body.applyImpulse({ x: -x * 40, y: 0, z: -z * 40 }, true);
    if (amount > 25) this.#ctx.services.tryGet('vfx')?.burst('blood', this.#at(point));
  }

  hurt(v: VehicleActor, info: DamageInfo): void {
    if (info.type === 'drown' || v.removed) return;
    const push = info.impulse;
    if (push && v.def.kind !== 'rail') {
      if (v.mode !== 'dynamic' && Math.hypot(...push) > v.def.physics.mass * 0.5) v.mode = 'dynamic';
      if (v.mode === 'dynamic') {
        const [x, y, z] = info.point ?? [v.position.x, v.position.y + 0.5, v.position.z];
        v.body.applyImpulseAtPoint({ x: push[0], y: push[1], z: push[2] }, { x, y, z }, true);
      }
    }
    if (v.wreck >= 0) return;
    v.health -= damageLoss(info, v.def.physics.mass);
    if (info.type === 'bullet' && info.point && v.salt * 100 % 1 < 0.4) this.#bend(v, info.point, 2.6);
    // Bullets set fire to a car but do not blow it up from one moment to the next.
    if (info.type !== 'explosion') v.health = Math.max(v.health, v.fire < 0 ? BURNS * 0.95 : 1);
  }

  /** The end of a vehicle. */
  blow(v: VehicleActor): void {
    const { services, events } = this.#ctx, { x, y, z } = v.position, mass = v.def.physics.mass, at = { x, y: y + v.def.dimensions.height * 0.4, z };
    v.health = 0;
    v.wreck = 0;
    v.fire = -1;
    v.alarmFor = 0;
    v.engineOn = false;
    v.siren = false;
    this.#blow(v);
    if (v.mode !== 'dynamic') v.mode = 'dynamic';
    // Up and over, away from where it is heavy. A bus only jumps.
    const lift = mass * (4.2 + v.salt * 1.6) * Math.min(1, (1700 / mass) ** 0.3), arm = turn(v.turn, (v.salt - 0.5) * 1.1, 0, v.def.dimensions.length * 0.12, this.#p);
    v.body.applyImpulseAtPoint({ x: 0, y: lift, z: 0 }, { x: x + arm.x, y: at.y + arm.y, z: z + arm.z }, true);
    events.emit('vehicle:exploded', { vehicle: v });
    for (const who of [...v.occupants.values()]) {
      if (who.kind !== 'player') who.damage?.({ amount: 1000, type: 'explosion', source: v });
      this.#crew.drop(who);
    }
    services.tryGet('vfx')?.burst('explosion', at, { scale: Math.min(3, Math.max(1, v.def.dimensions.length / 4.5)) });
    services.tryGet('vfx')?.decal('scorch', { x, y: y + 0.02, z }, { x: 0, y: 1, z: 0 }, 5);
    services.tryGet('npcs')?.panic(at, 60, v);
    const combat = services.tryGet('combat');
    if (combat) combat.explode(at, BLAST_RADIUS, BLAST, v);
    else this.#blast(at, v);
  }

  #blast(at: Point3, cause: VehicleActor): void {
    const near = [...this.#ctx.services.get('entities').near(at, BLAST_RADIUS + 3)];
    for (const e of near) {
      if (e === cause || !e.damage) continue;
      const dx = e.position.x - at.x, dy = e.position.y + 0.7 - at.y, dz = e.position.z - at.z, d = Math.max(0, Math.hypot(dx, dy, dz) - e.radius * 0.6);
      const share = 1 - d / BLAST_RADIUS;
      if (share <= 0) continue;
      const mass = e.kind === 'vehicle' ? (e as VehicleActor).def.physics.mass : 80, l = Math.hypot(dx, dy, dz) || 1, k = mass * (e.kind === 'vehicle' ? 5 : 9) * share;
      e.damage({ amount: BLAST * share * share * (e.kind === 'vehicle' ? 0.5 : 1), type: 'explosion', source: cause, impulse: [(dx / l) * k, (Math.max(0, dy / l) + 0.5) * k, (dz / l) * k] });
    }
  }

  forget(v: VehicleActor): void {
    this.#reported.delete(v.id);
  }

  #at([x, y, z]: Vec3): Point3 {
    const p = this.#p;
    p.x = x;
    p.y = y;
    p.z = z;
    return p;
  }
}
