import type { GameContext, Lod, TileKey, Vehicle, VehicleManifest } from '@contracts';
import '@contracts/ext/vehicles.ts';
import { clamp, hash32 } from '@core';
import { Copies, type Copy } from './copies.ts';
import type { Slot } from './slots.ts';

export interface Parked extends Slot {
  car: VehicleManifest;
  color: string;
  state: 'copy' | 'building' | 'real' | 'gone';
  vehicle: Vehicle | null;
}

/** Metres: real cars around somebody on foot, detailed pictures, pictures at all. */
const REAL = 30, FINE = 75;
const MOST_REAL = 26, MOST_COPIES = 330;
/** Metres the player walks before everything is sorted again, and seconds at most. */
const WALK = 8, SECONDS = 2;

/** All parked cars near the player: real vehicles close by, pictures further off. Every one can be stolen; then its place stays empty. */
export class CarPark {
  readonly copies: Copies;
  readonly #ctx: GameContext;
  readonly #tiles = new Map<TileKey, Parked[]>();
  /** Moved, hit or stolen: this car no longer belongs to its place. Kept while the game runs, also when the tile comes back. */
  readonly #empty = new Set<string>();
  readonly #real = new Set<Parked>();
  readonly #lost = new Set<Vehicle>();
  /** Real cars that are drawn until their picture has taken over, and seconds they wait for it. */
  readonly #leaving: Vehicle[] = [];
  #patience = 0;
  #x = Infinity;
  #z = Infinity;
  #left = 0;
  #building = 0;
  shown = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.copies = new Copies(ctx);
  }

  get total(): number {
    let n = 0;
    for (const t of this.#tiles.values()) n += t.length;
    return n;
  }
  /** Cars that no longer stand where they were. */
  get moved(): number {
    return this.#empty.size;
  }
  get real(): number {
    return this.#real.size;
  }

  add(key: TileKey, slots: Parked[]): void {
    this.#tiles.set(key, slots.filter((s) => !this.#empty.has(name(s))));
    this.#left = 0;
  }

  remove(key: TileKey): void {
    for (const p of this.#tiles.get(key) ?? []) if (p.state === 'real') this.#giveBack(p);
    this.#tiles.delete(key);
    this.#left = 0;
  }

  /** A vehicle of ours was taken, hit or pushed. */
  touched(vehicle: Vehicle): void {
    for (const p of this.#real) {
      if (p.vehicle !== vehicle) continue;
      this.#empty.add(name(p));
      this.#real.delete(p);
      p.state = 'gone';
      p.vehicle = null;
      this.#lost.add(vehicle);
      return;
    }
  }

  forget(vehicle: Vehicle): void {
    const i = this.#leaving.indexOf(vehicle);
    if (i >= 0) this.#leaving.splice(i, 1);
    this.touched(vehicle);
    this.#lost.delete(vehicle);
  }

  update(dt: number, at: { x: number; y: number; z: number }, speed: number, range: number): void {
    this.copies.work();
    // The picture is there: the real one may go.
    if (this.#leaving.length && ((this.#patience -= dt) <= 0 || this.copies.ready)) for (const v of this.#leaving.splice(0)) this.#ctx.services.get('vehicles').despawn(v);
    this.#left -= dt;
    const moved = Math.hypot(at.x - this.#x, at.z - this.#z);
    if (this.#left > 0 && moved < WALK + speed * 0.2) return;
    this.#left = SECONDS;
    this.#x = at.x;
    this.#z = at.z;
    this.#sort(at, REAL + speed * 1.6, range);
    this.#sweep(at);
  }

  #sort(at: { x: number; z: number }, real: number, range: number): void {
    const near: Array<{ p: Parked; d: number }> = [];
    for (const [key, list] of this.#tiles) {
      const [tx, tz] = key.split('_').map(Number), dx = Math.max(tx * 512 - at.x, at.x - tx * 512 - 512, 0), dz = Math.max(tz * 512 - at.z, at.z - tz * 512 - 512, 0);
      if (dx * dx + dz * dz > range * range) {
        for (const p of list) if (p.state === 'real') this.#giveBack(p);
        continue;
      }
      for (const p of list) {
        const d = Math.hypot(p.x - at.x, p.z - at.z);
        if (d < range) near.push({ p, d });
        else if (p.state === 'real') this.#giveBack(p);
      }
    }
    near.sort((a, b) => a.d - b.d);
    const copies: Copy[] = [];
    for (let i = 0; i < near.length; i++) {
      const { p, d } = near[i];
      if (p.state === 'gone') continue;
      const wanted = d < real && i < MOST_REAL;
      if (wanted && p.state === 'copy') this.#makeReal(p);
      else if (p.state === 'real' && d > real + 12) this.#giveBack(p);
      if (p.state === 'real' || copies.length >= MOST_COPIES) continue;
      copies.push({ id: p.car.id, color: p.color, lod: (d < FINE ? 1 : 2) as Lod, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, roll: p.roll, width: p.car.dimensions.width, length: p.car.dimensions.length });
    }
    this.shown = copies.length + this.#real.size;
    this.copies.show(copies);
  }

  #makeReal(p: Parked): void {
    if (this.#building > 3) return void (this.#left = Math.min(this.#left, 0.3));
    this.#building++;
    p.state = 'building';
    const tags = ['parked', p.car.class, ...(p.car.kind === 'car' && p.dice * 7 % 1 < 0.7 ? ['locked'] : [])];
    this.#ctx.services.get('vehicles').spawn(p.car.id, { position: [p.x, p.y, p.z], yaw: p.yaw, mode: 'parked', color: p.color, seed: hash32(name(p)), tags }).then((v) => {
      this.#building--;
      if (p.state !== 'building') return this.#ctx.services.get('vehicles').despawn(v);
      p.state = 'real';
      p.vehicle = v;
      this.#real.add(p);
      this.#left = 0;
    }, () => {
      this.#building--;
      p.state = 'copy';
    });
  }

  #giveBack(p: Parked): void {
    const { vehicle } = p;
    this.#real.delete(p);
    p.state = 'copy';
    p.vehicle = null;
    if (!vehicle) return;
    this.#leaving.push(vehicle);
    this.#patience = 2;
  }

  /** Cars that were moved stay where they are until nobody can miss them. */
  #sweep(at: { x: number; z: number }): void {
    for (const v of this.#lost) {
      if (v.occupants.size || v.tags.has('owned') || v.tags.has('mission') || Math.hypot(v.position.x - at.x, v.position.z - at.z) < 260) continue;
      this.#lost.delete(v);
      this.#ctx.services.get('vehicles').despawn(v);
    }
  }

  dispose(): void {
    for (const p of [...this.#real]) this.#giveBack(p);
    for (const v of this.#leaving.splice(0)) this.#ctx.services.get('vehicles').despawn(v);
    this.#tiles.clear();
    this.copies.dispose();
  }
}

const name = (s: Slot): string => `${s.x.toFixed(1)},${s.z.toFixed(1)}`;

/** Metres within which parked cars are drawn, by quality of the picture. */
export const rangeFor = (density: number): number => 130 + clamp(density, 0, 1) * 130;
