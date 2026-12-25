import type { CombatService, DamageInfo, EntityRef, GameContext, Npc, Point3, UiService, Unsubscribe, Vehicle, WeaponDef } from '@contracts';
import type { Fighter, FightPlan, Shot } from '@contracts/ext/combat.ts';
import '@contracts/ext/vehicles.ts';
import { Arsenal } from './arsenal.ts';
import { blast } from './blast.ts';
import { Gangs } from './fighters/gangs.ts';
import { Gunman } from './fighters/fighter.ts';
import { Fires } from './flight/fires.ts';
import { Projectiles } from './flight/projectiles.ts';
import { Hands } from './hands.ts';
import { Melee } from './melee.ts';
import { untouchable } from './shots/bodies.ts';
import { Gunshot } from './shots/gunshot.ts';
import { Tracers } from './shots/tracers.ts';
import { Tyres } from './tyres.ts';
import { Wheel } from './wheel/wheel.ts';

/** Service `combat`: everything that harms on purpose goes through here. */
export class Combat implements CombatService {
  readonly arsenal: Arsenal;
  readonly tyres: Tyres;
  readonly fires: Fires;
  readonly projectiles: Projectiles;
  readonly gangs: Gangs;
  readonly #ctx: GameContext;
  readonly #tracers: Tracers | null;
  readonly #gunshot: Gunshot;
  readonly #fighters = new Set<Gunman>();
  readonly #hands: Hands;
  readonly #wheel: Wheel | null;
  readonly #reticle: HTMLElement | null;
  readonly #unmount: Unsubscribe | null;
  readonly #now: { def: WeaponDef; magazine: number; ammo: number } = { def: null as unknown as WeaponDef, magazine: 0, ammo: 0 };
  #explained = false;
  #flash = 0;

  constructor(ctx: GameContext, defs: Iterable<WeaponDef>) {
    this.#ctx = ctx;
    const { services } = ctx, ui = services.tryGet('ui'), scene = services.tryGet('render')?.scene;
    this.arsenal = new Arsenal(defs);
    this.tyres = new Tyres(ctx);
    this.#tracers = scene ? new Tracers(scene) : null;
    this.#gunshot = new Gunshot(ctx, this.harm, this.tyres, this.#tracers);
    this.fires = new Fires(ctx, this.harm);
    this.projectiles = new Projectiles(ctx, this.harm, (at, radius, damage, who, weapon) => blast(ctx, this.harm, this.tyres, at, radius, damage, who, weapon), this.fires);
    this.#wheel = ui && typeof document !== 'undefined' ? new Wheel(ctx, ui, this.arsenal, (id) => this.select(id)) : null;
    [this.#reticle, this.#unmount] = ui && this.#wheel ? reticle(ui) : [null, null];
    this.#hands = new Hands(ctx, { arsenal: this.arsenal, melee: new Melee(ctx, this.harm), projectiles: this.projectiles, wheel: this.#wheel, shoot: (shot) => this.shoot(shot) });
    this.gangs = new Gangs(ctx, this);
  }

  /* ---------------------------------------------------------------- service */

  get weapons(): ReadonlyMap<string, WeaponDef> {
    return this.arsenal.catalogue;
  }

  get owned(): Arsenal['owned'] {
    return this.arsenal.owned;
  }

  /** The object is reused. */
  get current(): CombatService['current'] {
    const { def, rounds } = this.arsenal;
    if (!def) return null;
    this.#now.def = def;
    this.#now.magazine = rounds?.magazine ?? 0;
    this.#now.ammo = rounds?.ammo ?? 0;
    return this.#now;
  }

  get aiming(): boolean {
    return this.#hands.aiming;
  }

  give(weapon: string, ammo?: number): void {
    if (weapon === 'fists') return;
    if (!this.arsenal.give(weapon, ammo)) return this.#ctx.log('combat').warn(`unknown weapon "${weapon}"`);
    if (this.#explained) return;
    this.#explained = true;
    const input = this.#ctx.services.tryGet('input'), key = input?.label('holster') || 'H';
    this.#ctx.events.emit('ui:help', { text: { tr: `${key}: silahı çek ya da kaldır. Basılı tutarsan silah çarkı açılır.`, en: `${key}: draw or put away your weapon. Hold it for the weapon wheel.` }, seconds: 8 });
  }

  select(weapon: string | null): void {
    if (this.arsenal.select(weapon)) this.#hands.changed();
  }

  /** The player sits down, swims, falls: nothing stays in the hand. */
  bodyBusy(): void {
    this.#hands.empty();
    this.select(null);
  }

  confiscate(): number {
    const n = this.arsenal.confiscate();
    if (n) this.#hands.changed();
    return n;
  }

  explode(at: Point3, radius: number, damage: number, cause?: EntityRef): void {
    blast(this.#ctx, this.harm, this.tyres, at, radius, damage, cause ?? null, 'explosion');
  }

  shoot(shot: Shot): void {
    const def = this.arsenal.catalogue.get(shot.weapon);
    if (!def) return this.#ctx.log('combat').warn(`unknown weapon "${shot.weapon}"`);
    const own = this.#ctx.services.tryGet('vehicles')?.vehicleOf?.(shot.who) ?? (shot.who.kind === 'vehicle' ? (shot.who as Vehicle) : null);
    this.#gunshot.fire(shot, def, own);
  }

  engage(npc: Npc, plan: FightPlan): Fighter {
    for (const f of this.#fighters) if (f.npc === npc) f.release();
    const f = new Gunman(this.#ctx, npc, plan, plan.weapon ? (this.weapons.get(plan.weapon) ?? null) : null, (shot) => this.shoot(shot), (ended) => this.#fighters.delete(ended));
    this.#fighters.add(f);
    return f;
  }

  puncture(vehicle: Vehicle, wheel?: number): void {
    if (wheel !== undefined) this.tyres.burst(vehicle, wheel);
    else vehicle.def.wheels.forEach((_, i) => this.tyres.burst(vehicle, i));
  }

  /* ---------------------------------------------------------------- harm */

  /** The one door for all damage. People with the tag `fighter` would run away from a named attacker, so for them the event names it. */
  readonly harm = (entity: EntityRef, info: DamageInfo, by: EntityRef | null, weapon: string): void => {
    if (!entity.alive || !entity.damage || info.amount <= 0 || untouchable(entity)) return;
    entity.damage(by && !entity.tags.has('fighter') ? { ...info, source: by } : info);
    if (entity.kind === 'vehicle' && by) this.tyres.blame(entity, by);
    this.#ctx.events.emit('combat:hit', { entity, by, weapon, amount: info.amount, killed: !entity.alive });
    if (by?.kind === 'player' && entity.kind !== 'player') this.#flash = 0.2;
  };

  /* ---------------------------------------------------------------- frame */

  fixedUpdate(dt: number): void {
    this.tyres.fixedUpdate(dt);
  }

  update(dt: number): void {
    this.#hands.update(dt);
    for (const f of this.#fighters) f.update(dt);
    this.projectiles.update(dt);
    this.fires.update(dt);
    this.gangs.update(dt);
    this.#tracers?.update(dt);
    if (!this.#reticle) return;
    // On foot the HUD draws the crosshair; out of a car window it is this dot.
    this.#reticle.classList.toggle('on', this.#hands.aiming && this.#ctx.services.get('player').vehicle !== null);
    if (this.#flash > -1) this.#reticle.style.setProperty('--hit', String(Math.max(0, (this.#flash -= dt) * 5)));
    if (this.#flash <= 0) this.#flash = -2;
  }

  get stats(): string {
    return `${this.#fighters.size} fighters, ${this.projectiles.count} in the air, ${this.tyres.count} flat cars, ${this.gangs.count} quarrel`;
  }

  dispose(): void {
    for (const f of [...this.#fighters]) f.release();
    this.gangs.dispose();
    this.projectiles.dispose();
    this.fires.dispose();
    this.#tracers?.dispose();
    this.#wheel?.dispose();
    this.#unmount?.();
  }
}

function reticle(ui: UiService): [HTMLElement, Unsubscribe] {
  const dot = document.createElement('div');
  dot.className = 'combat-reticle';
  return [dot, ui.mount('hud', dot)];
}
