import type { EntityRef, GameContext, Vehicle, WeaponDef } from '@contracts';
import '@contracts/ext/combat.ts';
import { angleDelta } from '@core/math/index.ts';
import { untouchable } from './shots/bodies.ts';
import type { Harm } from './shots/gunshot.ts';

/** Bare hands: always there, never listed. Two punches and a kick that floors. */
export const FISTS: WeaponDef = {
  id: 'fists', name: { tr: 'Yumruk', en: 'Fists' }, about: { tr: 'Ruhsat istemez.', en: 'No licence needed.' }, kind: 'melee', damage: 11, range: 1.35, rate: 110, magazine: 0, spread: 0, price: 0, prop: '',
  melee: { combo: ['punch', 'punch', 'kick'], push: 290 }, hold: null,
};
/** Seconds from the start of the movement to the contact. */
const STRIKE: Readonly<Record<string, number>> = { punch: 0.22, kick: 0.33, swing: 0.36 };
/** Seconds without a blow after which the row starts again. */
const PAUSE = 0.9;
const WIDE = 1.05;

/** Where in its row the next blow is. Pure. */
export class Combo {
  #step = 0;
  #last = -Infinity;

  next(def: WeaponDef, now: number): { animation: string; last: boolean; power: number } {
    const row = def.melee?.combo ?? ['swing'];
    if (now - this.#last > PAUSE + 60 / def.rate) this.#step = 0;
    this.#last = now;
    const i = this.#step++ % row.length, last = i === row.length - 1;
    return { animation: row[i]!, last, power: 1 + i * 0.25 };
  }
}

/** Swings that land a moment after they start. */
export class Melee {
  readonly #ctx: GameContext;
  readonly #harm: Harm;
  readonly #combo = new Combo();
  #blow: { left: number; def: WeaponDef; power: number; push: number } | null = null;
  /** Seconds until the next blow may start. */
  wait = 0;
  #legs = 0;

  constructor(ctx: GameContext, harm: Harm) {
    this.#ctx = ctx;
    this.#harm = harm;
  }

  strike(def: WeaponDef): void {
    if (this.wait > 0) return;
    const { services, time } = this.#ctx, player = services.get('player'), blow = this.#combo.next(def, time.elapsed), target = this.#find(def.range + 0.9);
    this.wait = 60 / def.rate;
    this.#blow = { left: STRIKE[blow.animation] ?? 0.3, def, power: blow.power, push: def.melee ? (blow.last ? def.melee.push : def.melee.push * 0.25) : 60 };
    if (target) player.character.lookAt({ x: target.position.x, y: target.position.y + 1.4, z: target.position.z });
    if (blow.animation === 'kick') {
      player.character.play('kick', { once: true });
      this.#legs = 0.9;
    } else player.character.play(blow.animation as 'punch', { once: true, upperBody: true });
    services.tryGet('audio')?.play('weapon.melee', { position: player.position, rate: def.id === 'fists' ? 1.25 : 1 });
  }

  update(dt: number): void {
    this.wait -= dt;
    if (this.#legs > 0 && (this.#legs -= dt) <= 0) this.#ctx.services.get('player').character.play('idle');
    if (!this.#blow || (this.#blow.left -= dt) > 0) return;
    const { def, power, push } = this.#blow, { services } = this.#ctx, player = services.get('player'), target = this.#find(def.range);
    this.#blow = null;
    player.character.lookAt(null);
    if (!target) return this.#wall(def);
    const dx = target.position.x - player.position.x, dz = target.position.z - player.position.z, l = Math.hypot(dx, dz) || 1, at = { x: target.position.x - (dx / l) * 0.2, y: player.position.y + 1.25, z: target.position.z - (dz / l) * 0.2 };
    let amount = def.damage * power;
    // Fists knock people out, they do not kill.
    const health = (target as { health?: number }).health;
    if (def.id === 'fists' && target.kind === 'npc' && health !== undefined) amount = Math.min(amount, Math.max(0, health - 4));
    if (target.kind === 'vehicle') {
      services.tryGet('audio')?.play('impact.metal', { position: at });
      if (power > 1.2) services.tryGet('vfx')?.burst('glass', { ...at, y: target.position.y + (target as Vehicle).def.dimensions.height * 0.75 }, { scale: 0.5 });
    } else {
      services.tryGet('audio')?.play(def.id === 'fists' ? 'body.punch' : 'impact.body', { position: at });
      if (def.id === 'knife') services.tryGet('vfx')?.burst('blood', at, { direction: { x: dx / l, y: 0.3, z: dz / l }, scale: 0.35 });
      services.tryGet('camera')?.shake(0.06 * power, 0.12);
    }
    this.#harm(target, { amount, type: 'melee', point: [at.x, at.y, at.z], impulse: [(dx / l) * push, push * 0.2, (dz / l) * push] }, player, def.id);
  }

  /** The nearest one in front of the player. */
  #find(reach: number): EntityRef | null {
    const { services } = this.#ctx, player = services.get('player'), { x, y, z } = player.position;
    let best: EntityRef | null = null, least = Infinity;
    for (const e of services.get('entities').near(player.position, reach + 3, ['npc', 'animal', 'vehicle'])) {
      if (!e.alive || untouchable(e) || Math.abs(e.position.y - y) > 1.6 || e.tags.has('driver')) continue;
      const dx = e.position.x - x, dz = e.position.z - z, turn = Math.abs(angleDelta(player.yaw, Math.atan2(-dx, -dz)));
      let gap = Math.hypot(dx, dz) - Math.min(e.radius, 0.3);
      if (e.kind === 'vehicle') {
        // Distance to the box of the car, not to its middle.
        const v = e as Vehicle, c = Math.cos(v.yaw), s = Math.sin(v.yaw), lx = Math.abs(-dx * c + dz * s) - v.def.dimensions.width / 2, lz = Math.abs(-dx * s - dz * c) - v.def.dimensions.length / 2;
        gap = Math.hypot(Math.max(0, lx), Math.max(0, lz)) + 0.6;
      } else if (turn > WIDE) continue;
      if (gap > reach || (e.kind === 'vehicle' && turn > 1.5) || gap + turn * 0.5 >= least) continue;
      [best, least] = [e, gap + turn * 0.5];
    }
    return best;
  }

  #wall(def: WeaponDef): void {
    const { services } = this.#ctx, player = services.get('player'), o = { x: player.position.x, y: player.position.y + 1.2, z: player.position.z }, d = { x: -Math.sin(player.yaw), y: 0, z: -Math.cos(player.yaw) };
    const hit = services.get('physics').raycast(o, d, def.range, { layers: ['static', 'prop'], ignore: player });
    if (!hit) return;
    const at = { x: hit.point[0], y: hit.point[1], z: hit.point[2] }, body = hit.collider.parent();
    services.tryGet('audio')?.play(def.id === 'fists' ? 'body.punch' : 'impact.wood', { position: at, volume: 0.6 });
    if (hit.entity?.damage) this.#harm(hit.entity, { amount: def.damage, type: 'melee', point: hit.point, impulse: [d.x * 60, 10, d.z * 60] }, player, def.id);
    else if (body?.isDynamic()) body.applyImpulseAtPoint({ x: d.x * 40, y: 8, z: d.z * 40 }, at, true);
  }
}
