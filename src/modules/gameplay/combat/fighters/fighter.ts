import type { CombatService, GameContext, Npc, WeaponDef } from '@contracts';
import type { Fighter, FightPlan } from '@contracts/ext/combat.ts';
import '@contracts/ext/player.ts';
import { hitChance } from '../shots/ballistics.ts';
import { chooseMove, MERCY, rhythm, type Move } from './tactics.ts';

const LOOK = 0.3, THINK = 0.35;

/** One person with a weapon and a plan. Walking is done by the `npcs` module on command, everything about the weapon here. */
export class Gunman implements Fighter {
  readonly npc: Npc;
  plan: FightPlan;
  sees = false;
  over = false;
  readonly #ctx: GameContext;
  readonly #def: WeaponDef | null;
  readonly #shoot: NonNullable<CombatService['shoot']>;
  readonly #ended: (f: Gunman) => void;
  readonly #rng;
  #look: number;
  #think = 0;
  #blind = 0;
  #stood = 0;
  #magazine: number;
  #reload = 0;
  #left = 0;
  #wait: number;
  #move: Move | null = null;
  #busy = 0;
  #posed = false;
  readonly #thing: string | null;

  constructor(ctx: GameContext, npc: Npc, plan: FightPlan, def: WeaponDef | null, shoot: NonNullable<CombatService['shoot']>, ended: (f: Gunman) => void) {
    this.#ctx = ctx;
    this.npc = npc;
    this.plan = plan;
    this.#def = def && def.kind !== 'melee' ? def : null;
    this.#shoot = shoot;
    this.#ended = ended;
    this.#rng = ctx.rng(`fighter/${npc.id}`);
    this.#magazine = def?.magazine ?? 0;
    this.#look = this.#rng.range(0, LOOK);
    this.#wait = this.#rng.range(0.7, 1.6);
    (npc.tags as Set<string>).add('fighter');
    this.#thing = def ? (def.hold === undefined ? def.prop : def.hold) : null;
    npc.handle.hold(this.#thing, 'right');
    if (!this.#def) this.#brawl();
  }

  update(dt: number): void {
    const { npc, plan, plan: { target } } = this, def = this.#def;
    if (!npc.alive || this.over) return this.#ended(this);
    if (!target.alive) return this.release();
    const p = npc.position, t = target.position, metres = Math.hypot(t.x - p.x, t.z - p.z);
    if (!def) {
      // The brawl of the `npcs` module ends by itself after a while.
      if ((this.#think -= dt) <= 0) {
        this.#think = 6;
        this.#brawl();
      }
      return;
    }
    if ((this.#look -= dt) <= 0) {
      this.#look = LOOK;
      this.sees = metres < def.range * 1.2 && this.#clear();
    }
    this.#blind = this.sees ? 0 : this.#blind + dt;
    this.#stood += dt;
    this.#busy -= dt;
    if (this.#reload > 0 && (this.#reload -= dt) <= 0) this.#magazine = def.magazine;
    if ((this.#think -= dt) <= 0) {
      this.#think = THINK;
      this.#act(chooseMove({ metres, sees: this.sees, blind: this.#blind, magazine: this.#magazine, health: npc.health / 100, stood: this.#stood, distance: plan.distance ?? 14 }), def, metres);
    }
    if (this.sees) npc.handle.lookAt({ x: t.x, y: t.y + 1.2, z: t.z });
    this.#trigger(dt, def, metres);
  }

  /** Blows are the business of `npcs`, which empties the hands first. */
  #brawl(): void {
    this.npc.command({ type: 'attack', target: this.plan.target });
    this.npc.handle.hold(this.#thing, 'right');
  }

  #act(move: Move, def: WeaponDef, metres: number): void {
    const { npc, plan: { target, distance = 14 } } = this, p = npc.position, t = target.position;
    if (move === 'reload') {
      if (this.#reload <= 0) {
        this.#reload = (def.reload ?? 1.6) * 1.3;
        npc.handle.play('reload', { once: true, upperBody: true });
        this.#posed = false;
      }
      return;
    }
    if (this.#busy > 0) return;
    if (move === 'sidestep' || move === 'back-off') {
      const side = this.#rng.chance(0.5) ? 1 : -1, l = metres || 1, ux = (p.x - t.x) / l, uz = (p.z - t.z) / l, out = move === 'back-off' ? 6 : 0, wide = move === 'back-off' ? 1.5 : this.#rng.range(2.5, 5);
      npc.command({ type: 'goto', to: [p.x + ux * out - uz * side * wide, p.y, p.z + uz * out + ux * side * wide], speed: 'run' });
      this.#busy = move === 'back-off' ? 1.8 : 1.4;
      this.#stood = 0;
      this.#move = move;
      return;
    }
    if (move === this.#move) return;
    this.#move = move;
    this.#stood = 0;
    // `follow` walks up to that distance and then keeps facing the target.
    npc.command({ type: 'follow', target, distance: move === 'close-in' ? Math.max(2.5, distance * 0.5) : Math.max(distance * 1.7, metres + 1) });
  }

  #trigger(dt: number, def: WeaponDef, metres: number): void {
    const may = this.sees && this.#reload <= 0 && this.#magazine > 0 && metres < def.range && !this.npc.tags.has('down');
    if (may !== this.#posed) {
      this.#posed = may;
      this.npc.handle.play(may ? 'aim' : 'idle', { upperBody: true });
    }
    this.#wait -= dt;
    if (!may || this.#wait > 0) return;
    if (this.#left <= 0) {
      if (this.plan.mayShoot && !this.plan.mayShoot()) {
        this.#wait = 0.4;
        return;
      }
      this.#left = rhythm(def).shots;
    }
    const { gap, pause } = rhythm(def);
    this.#fire(def, metres);
    this.#wait = --this.#left > 0 ? gap : pause * this.#rng.range(0.75, 1.3);
  }

  #fire(def: WeaponDef, metres: number): void {
    const { npc, plan: { target, skill = 0.45 } } = this, { position: t, velocity: u } = target, me = target as { crouching?: boolean; vehicle?: unknown }, from = { x: 0, y: 0, z: 0 };
    this.#magazine--;
    npc.handle.bone('hand.r', from);
    from.y = Math.max(from.y, npc.position.y + 1.2);
    const l = metres || 1, dx = (t.x - npc.position.x) / l, dz = (t.z - npc.position.z) / l;
    from.x += dx * 0.4;
    from.z += dz * 0.4;
    const chance = hitChance({ metres, targetSpeed: Math.hypot(u.x, u.z), crouching: me.crouching ?? false, inVehicle: Boolean(me.vehicle), skill }), hits = this.#rng.next() < chance;
    // A miss goes past the shoulder: one hears it, and it strikes the wall behind.
    const off = hits ? this.#rng.range(-0.1, 0.1) : (this.#rng.chance(0.5) ? 1 : -1) * this.#rng.range(0.5, 1.1), low = me.crouching ? 0.7 : 1.15;
    this.#shoot({ who: npc, weapon: def.id, from: [from.x, from.y, from.z], at: [t.x - dz * off, t.y + low + (hits ? this.#rng.range(-0.3, 0.2) : this.#rng.range(-0.2, 0.6)), t.z + dx * off], scale: target.kind === 'player' ? MERCY : 0.7, spread: def.pellets ? def.spread : 0.15 });
    npc.handle.play('shoot', { once: true, upperBody: true });
    if (!hits && target.kind === 'player' && this.#rng.chance(0.6)) this.#ctx.services.tryGet('audio')?.play('weapon.whizz', { position: { x: t.x - dz * off, y: t.y + 1.5, z: t.z + dx * off } });
  }

  #clear(): boolean {
    const o = { x: this.npc.position.x, y: this.npc.position.y + 1.45, z: this.npc.position.z }, { target } = this.plan, t = target.position, vehicle = (target as { vehicle?: { id: number } | null }).vehicle;
    const dx = t.x - o.x, dy = t.y + 1.1 - o.y, dz = t.z - o.z, l = Math.hypot(dx, dy, dz);
    if (l < 1) return true;
    const hit = this.#ctx.services.get('physics').raycast(o, { x: dx / l, y: dy / l, z: dz / l }, l - 0.3, { layers: ['terrain', 'static', 'vehicle', 'tunnel'], ignore: this.npc });
    return !hit || (vehicle != null && hit.entity?.id === vehicle.id);
  }

  release(): void {
    if (this.over) return;
    this.over = true;
    if (this.npc.alive) {
      this.npc.release();
      this.npc.handle.lookAt(null);
      this.npc.handle.hold(null, 'right');
      this.npc.handle.play('idle', { upperBody: true });
    }
    (this.npc.tags as Set<string>).delete('fighter');
    this.#ended(this);
  }
}
