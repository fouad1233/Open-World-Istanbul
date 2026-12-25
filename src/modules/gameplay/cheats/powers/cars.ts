import type { GameContext, PhysicsService, Unsubscribe, Vehicle } from '@contracts';
import type { CheatPowers } from '@contracts/ext/cheats.ts';
import { approach } from '@core';
import { Flight } from './flight.ts';
import { Plate } from './plate.ts';

const isCar = (v: Vehicle): boolean => v.def.kind === 'car' || v.def.kind === 'bike' || v.def.kind === 'tracked';
/** Metres per second squared. */
const NITRO = 16;
const NITRO_TOP = 110;

/** What cheats do to vehicles. Works on the bodies from outside, before the controllers of the cars take their step. */
export class CarPowers {
  readonly #ctx: GameContext;
  readonly #powers: CheatPowers;
  readonly #physics: PhysicsService;
  readonly #flight: Flight;
  readonly #off: Unsubscribe[];
  readonly #light = new Set<Vehicle>();
  readonly #painted = new Set<Vehicle>();
  #raft: Plate | null = null;
  #hidden: Vehicle | null = null;
  #paint: string | null = null;
  #flame = 0;

  constructor(ctx: GameContext, powers: CheatPowers) {
    this.#ctx = ctx;
    this.#powers = powers;
    this.#physics = ctx.services.get('physics');
    this.#flight = new Flight(ctx, this.#physics);
    this.#off = [
      ctx.events.on('vehicle:spawned', ({ vehicle }) => powers.trafficPaint && this.#colour(vehicle, powers.trafficPaint)),
      ctx.events.on('vehicle:crash', ({ vehicle, other, impulse }) => {
        const mine = powers.carsExplosive ? this.#mine : null;
        if (!mine || impulse < 400) return;
        const hit = vehicle === mine ? other : other === mine ? vehicle : null;
        if (hit?.kind !== 'vehicle') return;
        // Later: the crash that is being reported still needs both of them.
        queueMicrotask(() => (hit as Vehicle).explode());
        mine.repair();
      }),
    ];
  }

  get #mine(): Vehicle | null {
    return this.#ctx.services.tryGet('player')?.vehicle ?? null;
  }

  dispose(): void {
    for (const f of this.#off) f();
    this.#show(null);
    this.#flight.end();
    this.#raft?.dispose();
    for (const v of this.#light) if (this.#ctx.services.tryGet('vehicles')?.all.has(v)) v.body.setGravityScale(1, true);
  }

  fixedUpdate(dt: number): void {
    const p = this.#powers, v = this.#mine, car = v && isCar(v) && v.mode === 'dynamic' ? v : null;
    if (car && p.carsFly) this.#flight.step(car, dt);
    else this.#flight.end();
    this.#float(p.carsFloat ? car : null);
    if (car && p.carsGrip && !this.#flight.vehicle) grip(car, dt);
    if (car && p.carsNitro) this.#nitro(car, dt);
  }

  update(): void {
    const p = this.#powers, vehicles = this.#ctx.services.tryGet('vehicles');
    this.#show(p.carsHidden ? this.#mine : null);
    if (p.trafficPaint !== this.#paint && vehicles) {
      this.#paint = p.trafficPaint;
      for (const v of vehicles.all) this.#paint ? this.#colour(v, this.#paint) : this.#painted.has(v) && v.paint(v.def.colors[v.id % v.def.colors.length] ?? '#d9d9d6');
      if (!this.#paint) this.#painted.clear();
    }
    if ((p.carsWeightless || this.#light.size) && vehicles) this.#weigh(vehicles.all, p.carsWeightless);
  }

  #colour(v: Vehicle, color: string): void {
    if (v === this.#mine || !isCar(v)) return;
    v.paint(color);
    this.#painted.add(v);
  }

  #weigh(all: ReadonlySet<Vehicle>, none: boolean): void {
    for (const v of this.#light) if (!all.has(v)) this.#light.delete(v);
    for (const v of all) {
      if (!isCar(v) || this.#light.has(v) === none) continue;
      v.body.setGravityScale(none ? 0 : 1, true);
      none ? this.#light.add(v) : this.#light.delete(v);
    }
  }

  #show(v: Vehicle | null): void {
    if (this.#hidden && this.#hidden !== v) this.#hidden.model.root.visible = true;
    this.#hidden = v;
    if (v) v.model.root.visible = false;
  }

  /** A sheet of glass on the waves, as wide as the wheels need. */
  #float(car: Vehicle | null): void {
    const { services } = this.#ctx, at = car?.body.translation(), wet = at && at.y > -1.5 && at.y < 6 && services.tryGet('world')?.isWater(at.x, at.z);
    if (!wet) {
      if (this.#raft) this.#raft.on = false;
      return;
    }
    const raft = (this.#raft ??= new Plate(this.#physics, 9)), u = car!.body.linvel(), y = (services.tryGet('water')?.heightAt(at.x, at.z) ?? 0) + 0.08;
    raft.on = true;
    raft.put(at.x + u.x * 0.05, y, at.z + u.z * 0.05);
    if (car!.speed > 6) services.tryGet('water')?.addWake(car!.id, car!.position, car!.yaw, car!.speed, car!.def.dimensions.width);
  }

  #nitro(car: Vehicle, dt: number): void {
    const { services } = this.#ctx;
    if (!services.get('input').down('boost') || car.speed > NITRO_TOP) return;
    const { x, z } = car.position, s = Math.sin(car.yaw), c = Math.cos(car.yaw), k = car.body.mass() * NITRO * dt;
    car.body.applyImpulse({ x: -s * k, y: 0, z: -c * k }, true);
    this.#flame = approach(this.#flame, 0, dt);
    if (this.#flame > 0) return;
    this.#flame = 0.03;
    const back = car.def.dimensions.length / 2 + 0.1;
    services.tryGet('vfx')?.burst('muzzle', { x: x + s * back, y: car.position.y + 0.35, z: z + c * back }, { direction: { x: s, y: 0.05, z: c }, scale: 1.6, color: '#7fb4ff' });
  }
}

/** Takes the sideways slide out of a car that stands on its wheels. */
function grip(car: Vehicle, dt: number): void {
  if (!(car.wheels?.some((w) => w.grounded) ?? false)) return;
  const v = car.body.linvel(), c = Math.cos(car.yaw), s = Math.sin(car.yaw), side = v.x * c - v.z * s, k = side * Math.min(1, 14 * dt);
  car.body.setLinvel({ x: v.x - c * k, y: v.y, z: v.z + s * k }, true);
}
