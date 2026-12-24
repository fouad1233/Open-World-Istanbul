import type { EntityRef, GameContext, Vehicle } from '@contracts';

interface Flat { wheels: Set<number>; checked: number }

/**
 * Tyres without air. The vehicle modules know nothing of it: a flat tyre is a brake at its corner that grows with the speed,
 * so the car pulls to that side and never gets fast again until somebody repairs it.
 */
export class Tyres {
  readonly #ctx: GameContext;
  readonly #flats = new Map<Vehicle, Flat>();
  readonly #guilty = new Map<number, { who: EntityRef; at: number }>();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get count(): number {
    return this.#flats.size;
  }

  /** Who harmed this vehicle last; it answers for what the wreck does. */
  blame(v: EntityRef, who: EntityRef): void {
    this.#guilty.set(v.id, { who, at: this.#ctx.time.elapsed });
  }

  guilty(v: EntityRef): EntityRef | null {
    const g = this.#guilty.get(v.id);
    return g && this.#ctx.time.elapsed - g.at < 25 ? g.who : null;
  }

  burst(v: Vehicle, wheel: number): void {
    const def = v.def.wheels[wheel];
    if (!def || !['car', 'bike', 'bicycle'].includes(v.def.kind)) return;
    const flat = this.#flats.get(v) ?? { wheels: new Set<number>(), checked: 0 };
    if (flat.wheels.has(wheel)) return;
    this.#flats.set(v, flat);
    flat.wheels.add(wheel);
    // A full bill of health means repaired, so a flat car never has one.
    v.health = Math.min(v.health, 999);
    if (v.mode === 'kinematic') v.mode = 'dynamic';
    v.model.node(def.node)?.scale.setScalar(0.86);
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), [x, y, z] = def.position, at = { x: v.position.x + x * c + z * s, y: v.position.y + y, z: v.position.z - x * s + z * c };
    this.#ctx.services.tryGet('vfx')?.burst('dust', at, { scale: 0.6 });
    this.#ctx.services.tryGet('audio')?.play('vehicle.air-brake', { position: at, rate: 1.5 });
  }

  /** Before the physics step. */
  fixedUpdate(dt: number): void {
    for (const [v, flat] of this.#flats) {
      if (v.health >= 1000) {
        this.#mend(v, flat);
        continue;
      }
      if (v.mode !== 'dynamic') continue;
      const u = v.body.linvel(), speed = Math.hypot(u.x, u.z);
      if (speed < 1) continue;
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), t = v.body.translation(), brake = (v.def.physics.mass * (0.25 + speed * 0.05) * dt) / speed;
      for (const i of flat.wheels) {
        const [x, , z] = v.def.wheels[i]!.position;
        v.body.applyImpulseAtPoint({ x: -u.x * brake, y: 0, z: -u.z * brake }, { x: t.x + x * c + z * s, y: t.y, z: t.z - x * s + z * c }, false);
      }
      if ((flat.checked -= dt) < 0 && speed > 9) {
        flat.checked = 0.22;
        const i = [...flat.wheels][0]!, [x, , z] = v.def.wheels[i]!.position;
        this.#ctx.services.tryGet('vfx')?.burst('sparks', { x: v.position.x + x * c + z * s, y: v.position.y + 0.05, z: v.position.z - x * s + z * c }, { direction: { x: -u.x / speed, y: 0.4, z: -u.z / speed }, scale: 0.4 });
      }
    }
  }

  #mend(v: Vehicle, flat: Flat): void {
    for (const i of flat.wheels) v.model.node(v.def.wheels[i]!.node)?.scale.setScalar(1);
    this.#flats.delete(v);
  }

  forget(v: Vehicle): void {
    this.#flats.delete(v);
    this.#guilty.delete(v.id);
  }
}
