import type { EntityRef, GameContext, LightHandle, Point3, VfxHandle, WeaponDef } from '@contracts';
import { untouchable } from '../shots/bodies.ts';
import type { Harm } from '../shots/gunshot.ts';

const BURNS = 9, TICK = 0.5;
interface Fire { p: Point3; radius: number; def: WeaponDef; who: EntityRef; left: number; tick: number; flames: VfxHandle[]; lamp: LightHandle | null }

/** Burning petrol on the ground. */
export class Fires {
  readonly #ctx: GameContext;
  readonly #harm: Harm;
  readonly #all: Fire[] = [];

  constructor(ctx: GameContext, harm: Harm) {
    this.#ctx = ctx;
    this.#harm = harm;
  }

  light(at: Point3, radius: number, def: WeaponDef, who: EntityRef): void {
    const { services } = this.#ctx, world = services.tryGet('world'), vfx = services.tryGet('vfx'), flames: VfxHandle[] = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, r = radius * 0.8 * Math.sqrt(i / 6), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, y = world?.surfaceHeight(x, z, at.y + 1) ?? at.y;
      const flame = vfx?.emitter('fire', { x, y: Math.max(y, at.y - 2), z }, { scale: 0.7 });
      if (flame) flames.push(flame);
    }
    vfx?.decal('scorch', { x: at.x, y: at.y + 0.03, z: at.z }, { x: 0, y: 1, z: 0 }, radius * 1.4);
    services.tryGet('npcs')?.panic(at, 30, who);
    const lamp = services.tryGet('lights')?.add({ position: [at.x, at.y + 1.2, at.z], color: '#ff8a34', intensity: 60, range: 18, when: 'always' }) ?? null;
    this.#all.push({ p: { ...at }, radius, def, who, left: BURNS, tick: 0, flames, lamp });
  }

  update(dt: number): void {
    for (let i = this.#all.length - 1; i >= 0; i--) {
      const f = this.#all[i]!;
      f.left -= dt;
      if (f.left < 2) for (const flame of f.flames) flame.setRate(Math.max(0, f.left / 2));
      if (f.lamp) f.lamp.intensity = 60 * Math.min(1, f.left / 2) * (0.85 + 0.15 * Math.sin(f.left * 23));
      if ((f.tick -= dt) <= 0) {
        f.tick = TICK;
        for (const e of [...this.#ctx.services.get('entities').near(f.p, f.radius)]) if (e.alive && e.damage && !untouchable(e) && Math.abs(e.position.y - f.p.y) < 2) this.#harm(e, { amount: f.def.damage * TICK * 1.4, type: 'fire', point: [f.p.x, f.p.y, f.p.z] }, f.who, f.def.id);
      }
      if (f.left <= 0) {
        this.#out(f);
        this.#all.splice(i, 1);
      }
    }
  }

  #out(f: Fire): void {
    for (const flame of f.flames) flame.stop();
    f.lamp?.remove();
  }

  dispose(): void {
    for (const f of this.#all) this.#out(f);
    this.#all.length = 0;
  }
}
