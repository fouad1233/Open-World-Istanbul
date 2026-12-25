import type { GameContext, Rng, Vec3, Vehicle, WorldService } from '@contracts';
import { angleDelta, approach, clamp } from '@core';
import { Skipper } from '../pilot/skipper.ts';
import type { Motorists } from './motorist.ts';
import { rush } from './demand.ts';
import type { Scene } from './spawner.ts';

/** Metres: boats live between these distances from the player. */
const NEAR = 160, FAR = 850, GONE = 1050;
const MOST = 7;
const CRUISE: Record<string, number> = { fishing: 3.5, ferry: 6.5, speedboat: 13, yacht: 4, jetski: 14, ship: 9 };
const at: [number, number, number] = [0, 0, 0], drive: [number, number, number] = [0, 0, 0];

interface Boat { vehicle: Vehicle; skipper: Skipper; to: Vec3; speed: number; yaw: number; think: number; draft: number }

/** A few boats on open water around the player, on their way somewhere. Ferries by timetable belong to somebody else. */
export class Sea {
  readonly #ctx: GameContext;
  readonly #world: WorldService;
  readonly #rng: Rng;
  readonly #people: Motorists;
  readonly #boats = new Map<Vehicle, Boat>();
  #building = false;
  #pause = 2;

  constructor(ctx: GameContext, world: WorldService, people: Motorists) {
    this.#ctx = ctx;
    this.#world = world;
    this.#people = people;
    this.#rng = ctx.rng('traffic-sea');
  }

  get count(): number {
    return this.#boats.size;
  }

  update(dt: number, scene: Scene): void {
    if ((this.#pause -= dt) <= 0) {
      this.#pause = 1.5;
      if (!this.#building && this.#boats.size < Math.round(MOST * clamp(rush(scene.hour), 0.3, 1) * Math.min(1, scene.setting))) this.#launch(scene);
      for (const { vehicle } of this.#boats.values()) if (Math.hypot(vehicle.position.x - scene.x, vehicle.position.z - scene.z) > GONE) this.#remove(vehicle);
    }
    const water = this.#ctx.services.tryGet('water'), entities = this.#ctx.services.get('entities');
    for (const b of this.#boats.values()) {
      const { vehicle: v } = b;
      // Rammed or boarded: from now on it belongs to the waves, or to the player.
      if (v.mode !== 'kinematic') {
        this.#boats.delete(v);
        continue;
      }
      if ((b.think -= dt) <= 0) {
        b.think = 0.5;
        if (Math.hypot(b.to[0] - v.position.x, b.to[2] - v.position.z) < 60) b.to = this.#somewhere(v.position.x, v.position.z, 1200) ?? b.to;
        b.skipper.plan(this.#world, entities, v, b.to, b.speed, b.draft, 0.5);
      }
      const length = v.def.dimensions.length, cruise = CRUISE[v.def.class] ?? 6;
      b.speed = approach(b.speed, cruise * b.skipper.power, dt * 0.9);
      b.yaw += clamp(angleDelta(b.yaw, b.skipper.course), -1, 1) * Math.min(0.7, 5 / length) * dt;
      drive[0] = -Math.sin(b.yaw) * b.speed;
      drive[2] = -Math.cos(b.yaw) * b.speed;
      at[0] = v.position.x + drive[0] * dt;
      at[2] = v.position.z + drive[2] * dt;
      at[1] = water ? (water.heightAt(at[0] + drive[0] * 0.2, at[2]) + water.heightAt(at[0] - drive[0] * 0.2, at[2])) * clamp(4 / length, 0.1, 0.5) : 0;
      v.place(at, b.yaw, drive);
    }
  }

  #launch(scene: Scene): void {
    const angle = this.#rng.next() * Math.PI * 2, d = this.#rng.range(NEAR, FAR), x = scene.x + Math.cos(angle) * d, z = scene.z + Math.sin(angle) * d;
    if ((d < 450 && scene.sees(x, 0, z)) || !this.#open(x, z, 28)) return;
    const vehicles = this.#ctx.services.get('vehicles'), weights: Record<string, number> = {};
    for (const v of vehicles.catalogue.values()) if (v.kind === 'boat' && v.traffic > 0 && !vehicles.broken?.has(v.id) && !v.tags?.includes('oars')) weights[v.id] = v.traffic;
    const to = this.#somewhere(x, z, 1500);
    if (!to || !Object.keys(weights).length) return;
    this.#building = true;
    const yaw = Math.atan2(-(to[0] - x), -(to[2] - z));
    vehicles.spawn(this.#rng.weighted(weights), { position: [x, 0, z], yaw, mode: 'kinematic', tags: ['traffic'] }).then((v) => {
      this.#building = false;
      this.#boats.set(v, { vehicle: v, skipper: new Skipper(), to, speed: 2, yaw, think: 0, draft: v.def.physics.type === 'boat' ? v.def.physics.draft : 1.5 });
      this.#people.seat(v);
    }, () => void (this.#building = false));
  }

  #somewhere(x: number, z: number, reach: number): Vec3 | null {
    for (let i = 0; i < 12; i++) {
      const a = this.#rng.next() * Math.PI * 2, d = this.#rng.range(reach * 0.4, reach), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (this.#open(px, pz, 40)) return [px, 0, pz];
    }
    return null;
  }

  #open(x: number, z: number, room: number): boolean {
    for (const [dx, dz] of [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]]) if (!this.#world.isWater(x + dx, z + dz) || this.#world.waterDepth(x + dx, z + dz) < 3) return false;
    return true;
  }

  #remove(v: Vehicle): void {
    this.#boats.delete(v);
    this.#ctx.services.get('vehicles').despawn(v);
    this.#people.drop(v);
  }

  forget(v: Vehicle): void {
    this.#boats.delete(v);
  }

  dispose(): void {
    for (const v of [...this.#boats.keys()]) this.#remove(v);
  }
}
