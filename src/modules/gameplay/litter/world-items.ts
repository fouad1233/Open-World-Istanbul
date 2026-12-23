import type RAPIER from '@dimforge/rapier3d-compat';
import type { GameContext, Interactable, LocalText, Unsubscribe } from '@contracts';
import '@contracts/ext/interaction.ts';
import type { DroppedItem, WorldItemService } from '@contracts/ext/world-items.ts';
import { lookOf } from './looks.ts';
import { Pile, type Lying } from './pile.ts';

const GRAVITY = 9.81;
/** More would only be noise; the oldest litter goes first. */
const MOST = 350, MOST_FLYING = 32;
const LIFETIME = 600;
/** Calm for so long, or in the air for longer than anything falls: it lies. */
const CALM_SECONDS = 0.35, LONGEST_FALL = 9;
/** In the sea it drifts for a while. */
const AFLOAT = 60;
const AUTO_REACH = 1.2;
const DENSITY = 250;

export interface WorldItem extends Lying {
  readonly item: string;
  readonly count: number;
  /** Rubbish: cleaners take it. */
  readonly trash: boolean;
  readonly auto: boolean;
  state: 'flying' | 'resting' | 'afloat';
  /** Seconds since it was dropped. */
  age: number;
  readonly lifetime: number;
  /** Metres per second, only while flying. */
  readonly velocity: { x: number; y: number; z: number };
  /** The arc of a throw: asks every frame whether it has hit something special. True = it is gone. */
  watch: ((item: WorldItem) => boolean) | null;
  body: RAPIER.RigidBody | null;
  calm: number;
  off: Unsubscribe | null;
}

/** Falls with the physics, sleeps without it: a resting thing costs nothing but its place in the picture. */
export class WorldItems implements WorldItemService {
  readonly all = new Set<WorldItem>();
  readonly #ctx: GameContext;
  readonly #pile: Pile | null;
  readonly #random: () => number;
  /** Takes an item in the name of the player; false = not wanted. */
  readonly #take: (item: WorldItem) => boolean;
  #dirty = false;
  #autoWait = 0;
  prepareThrow?: (item: string) => boolean;

  constructor(ctx: GameContext, take: (item: WorldItem) => boolean) {
    this.#ctx = ctx;
    this.#take = take;
    const scene = ctx.services.tryGet('render')?.scene;
    this.#pile = scene ? new Pile(scene) : null;
    const rng = ctx.rng('litter');
    this.#random = () => rng.next();
  }

  get flying(): number {
    let n = 0;
    for (const item of this.all) if (item.state === 'flying') n++;
    return n;
  }

  drop(dropped: DroppedItem): Unsubscribe {
    const item = this.put(dropped);
    return () => this.remove(item);
  }

  put(dropped: DroppedItem): WorldItem {
    const { services } = this.#ctx, [x, y, z] = dropped.position, [vx, vy, vz] = dropped.velocity ?? [0, 0, 0];
    const def = services.tryGet('inventory')?.items.get(dropped.item), spin = this.#random() * Math.PI;
    const item: WorldItem = {
      item: dropped.item, count: dropped.count ?? 1, trash: def?.kind === 'trash' || dropped.item === 'garbage-bag', auto: dropped.auto ?? false,
      look: lookOf(this.#ctx, dropped.item), x, y, z, turn: { x: 0, y: Math.sin(spin), z: 0, w: Math.cos(spin) },
      state: 'flying', age: 0, lifetime: dropped.lifetime ?? LIFETIME, velocity: { x: vx, y: vy, z: vz }, watch: null, body: null, calm: 0, off: null,
    };
    if (this.all.size >= MOST) this.#forgetOldest();
    this.all.add(item);
    // Where no ground is loaded a body would fall for ever.
    if (services.tryGet('world')?.isReady(x, z, 2) === false || this.flying > MOST_FLYING) this.#rest(item, true);
    else this.#throwBody(item);
    this.#dirty = true;
    return item;
  }

  #forgetOldest(): void {
    for (const item of this.all) if (item.trash) return this.remove(item);
    for (const item of this.all) return this.remove(item);
  }

  #throwBody(item: WorldItem): void {
    const physics = this.#ctx.services.tryGet('physics');
    if (!physics) return;
    const { rapier } = physics, { half } = item.look, { x, y, z } = item.velocity, r = this.#random;
    const desc = rapier.RigidBodyDesc.dynamic().setTranslation(item.x, item.y, item.z).setRotation(item.turn).setLinvel(x, y, z)
      .setAngvel({ x: (r() - 0.5) * 9, y: (r() - 0.5) * 9, z: (r() - 0.5) * 9 }).setLinearDamping(0.15).setAngularDamping(1.2).setCcdEnabled(true);
    item.body = physics.createBody(desc, [{ shape: 'box', center: [0, 0, 0], halfExtents: [half.x, half.y, half.z] }], { layer: 'prop', density: DENSITY, friction: 0.8, restitution: item.trash ? 0.15 : 0.25 });
  }

  update(dt: number): void {
    const { services } = this.#ctx, world = services.tryGet('world'), water = services.tryGet('water');
    for (const item of this.all) {
      item.age += dt;
      if (item.age > item.lifetime) {
        this.remove(item);
        continue;
      }
      if (item.state === 'resting') continue;
      if (item.state === 'afloat') {
        // Half in the water, rocking.
        item.y = (water?.heightAt(item.x, item.z) ?? 0) + item.look.half.y * 0.2;
        item.turn.x = Math.sin(item.age * 1.3) * 0.12;
        this.#dirty = true;
        continue;
      }
      this.#dirty = true;
      if (item.body) this.#readBody(item, item.body, dt);
      else this.#fall(item, dt);
      if (item.watch?.(item)) {
        this.remove(item);
        continue;
      }
      if (item.y < 0.4 && world?.isWater(item.x, item.z) && item.y < (water?.heightAt(item.x, item.z) ?? 0)) this.#splash(item);
      else if (item.calm > CALM_SECONDS || item.age > LONGEST_FALL) this.#rest(item, false);
    }
    this.#collectAuto(dt);
    if (this.#dirty) this.#pile?.draw(this.all);
    this.#dirty = false;
  }

  #readBody(item: WorldItem, body: RAPIER.RigidBody, dt: number): void {
    const p = body.translation(), q = body.rotation(), v = body.linvel(), w = body.angvel();
    item.x = p.x;
    item.y = p.y;
    item.z = p.z;
    Object.assign(item.turn, { x: q.x, y: q.y, z: q.z, w: q.w });
    Object.assign(item.velocity, { x: v.x, y: v.y, z: v.z });
    const slow = body.isSleeping() || Math.hypot(v.x, v.y, v.z) + Math.hypot(w.x, w.y, w.z) * 0.1 < 0.12;
    item.calm = slow ? item.calm + dt : 0;
  }

  /** Without the physics module: a plain throw onto the ground. */
  #fall(item: WorldItem, dt: number): void {
    const v = item.velocity;
    v.y -= GRAVITY * dt;
    item.x += v.x * dt;
    item.y += v.y * dt;
    item.z += v.z * dt;
    const floor = (this.#ctx.services.tryGet('world')?.surfaceHeight(item.x, item.z, item.y + 1) ?? 0) + item.look.half.y;
    if (item.y > floor) return;
    item.y = floor;
    item.calm = CALM_SECONDS + 1;
  }

  #splash(item: WorldItem): void {
    const { services } = this.#ctx;
    this.#dropBody(item);
    item.state = 'afloat';
    item.watch = null;
    (item as { lifetime: number }).lifetime = Math.min(item.lifetime, item.age + AFLOAT);
    services.tryGet('vfx')?.burst('splash', item, { scale: 0.25 });
    services.tryGet('audio')?.play('impact.water', { position: item, volume: 0.4 });
    if (!item.trash) this.#offer(item);
  }

  #rest(item: WorldItem, toGround: boolean): void {
    this.#dropBody(item);
    item.state = 'resting';
    item.watch = null;
    if (toGround) item.y = (this.#ctx.services.tryGet('world')?.surfaceHeight(item.x, item.z, item.y + 1) ?? item.y) + item.look.half.y;
    this.#offer(item);
  }

  #dropBody(item: WorldItem): void {
    if (item.body) this.#ctx.services.tryGet('physics')?.removeBody(item.body);
    item.body = null;
  }

  #offer(item: WorldItem): void {
    if (item.auto || item.off || item.item === 'crumb') return;
    const { services } = this.#ctx;
    const name = services.tryGet('inventory')?.items.get(item.item)?.name ?? services.tryGet('combat')?.weapons.get(item.item)?.name;
    const interactable: Interactable = {
      id: `item-${item.item}`, position: item, radius: 1.4,
      // Money and weapons first, rubbish after everything else.
      priority: item.trash ? -2 : item.item === 'money' ? 1 : 0,
      prompt: () => promptFor(item, services.tryGet('ui')?.money(item.count) ?? `${item.count} ₺`),
      ...(name && item.item !== 'money' ? { detail: item.count > 1 && !services.tryGet('combat')?.weapons.has(item.item) ? { tr: `${name.tr} (${item.count})`, en: `${name.en} (${item.count})` } : name } : {}),
      use: () => this.pick(item),
    };
    item.off = services.get('interaction').add(interactable);
  }

  pick(item: WorldItem): void {
    if (this.all.has(item) && this.#take(item)) this.remove(item);
  }

  #collectAuto(dt: number): void {
    if ((this.#autoWait -= dt) > 0) return;
    this.#autoWait = 0.12;
    const player = this.#ctx.services.get('player');
    if (player.mode !== 'foot' && player.mode !== 'swim') return;
    const { x, y, z } = player.position;
    for (const item of this.all) {
      if (item.auto && item.age > 0.6 && (item.x - x) ** 2 + (item.z - z) ** 2 < AUTO_REACH ** 2 && Math.abs(item.y - y) < 1.8) this.pick(item);
    }
  }

  remove(item: WorldItem): void {
    if (!this.all.delete(item)) return;
    this.#dropBody(item);
    item.off?.();
    item.off = null;
    this.#dirty = true;
  }

  dispose(): void {
    for (const item of [...this.all]) this.remove(item);
    this.#pile?.dispose();
  }
}

function promptFor(item: WorldItem, money: string): LocalText {
  if (item.item === 'money') return { tr: `Parayı al (${money})`, en: `Take the money (${money})` };
  return item.trash ? { tr: 'Çöpü yerden al', en: 'Pick up the litter' } : { tr: 'Yerden al', en: 'Pick up' };
}
