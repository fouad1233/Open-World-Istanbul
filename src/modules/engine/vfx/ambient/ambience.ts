import type { EnvironmentService, GameContext, Point3, Rng, WorldService } from '@contracts';
import { hash2 } from '@core';
import type { VfxSystem } from '../vfx-system.ts';
import { Places, type PlaceKind } from './places.ts';
import { Seats } from './seats.ts';
import { rates, type Conditions } from './when.ts';

interface Group {
  kind: PlaceKind | 'park' | 'manhole';
  seats: Seats;
  radius: number;
  near: Float32Array;
}

/** One group of places is looked at per interval, so the work never falls into one frame. */
const INTERVAL = 0.2;
const PARKS = new Set(['park', 'garden', 'forest', 'grass', 'cemetery']);
/** Shows above the water: off Ortaköy, at the Maiden's Tower, at the mouth of the Golden Horn. */
const STAGES = [[41.0462, 29.0312], [41.0222, 29.0021], [41.0215, 28.9805]] as const;
const CLUBS = [['#ffb300', '#c8102e'], ['#ffd400', '#123a8c'], ['#ffffff', '#9aa0a6'], ['#7a1f2b', '#4aa3df']] as const;
/** Farther away nobody sees a show. */
const STAGE_REACH = 6000;

/**
 * Life that places have by themselves: stoves smoke in winter, plane trees drop their leaves in November, fireflies glow in the
 * parks in June, a southerly gale throws the sea over the quays, and on New Year's Eve rockets rise above the Bosphorus.
 */
export class Ambience {
  readonly #vfx: VfxSystem;
  readonly #ctx: GameContext;
  readonly #world: WorldService;
  readonly #environment: EnvironmentService | undefined;
  readonly #rng: Rng;
  readonly #places: Places;
  readonly #groups: Group[];
  readonly #now: Conditions = { month: 5, hour: 12, night: 0, wind: 2, rain: 0, snow: 0 };
  readonly #spot: Point3 = { x: 0, y: 0, z: 0 };
  readonly #up: Point3 = { x: 0, y: 1, z: 0 };
  readonly #off: Array<() => void> = [];
  #turn = 0;
  #wait = 0;
  #nextWave = 0;

  constructor(vfx: VfxSystem, ctx: GameContext, world: WorldService) {
    this.#vfx = vfx;
    this.#ctx = ctx;
    this.#world = world;
    this.#environment = ctx.services.tryGet('environment');
    this.#rng = ctx.rng('vfx ambience');
    this.#places = new Places(world);
    const group = (kind: Group['kind'], count: number, radius: number, open: (at: Point3) => ReturnType<VfxSystem['ambient']>): Group =>
      ({ kind, radius, near: new Float32Array(count * 3), seats: new Seats(count, open) });
    this.#groups = [
      group('chimney', 10, 350, (at) => vfx.ambient('chimney', at)),
      group('fountain', 3, 180, (at) => vfx.ambient('fountain', at)),
      group('bakery', 3, 50, (at) => vfx.emitter('steam', at, { scale: 1.3 })),
      group('tree', 4, 45, (at) => vfx.emitter('leaves', at)),
      group('park', 5, 55, (at) => vfx.ambient('fireflies', at)),
      group('manhole', 3, 70, (at) => vfx.ambient('manhole', at)),
    ];
    this.#off.push(world.addLayer(this.#places), ctx.events.on('env:hour', ({ hour, day }) => this.#celebrate(hour, day)));
    ctx.debug.value('Effects', 'ambient places', () => this.#groups.map((g) => `${g.kind} ${g.seats.used}`).join(', '));
  }

  update(dt: number): void {
    this.#wait -= dt;
    if (this.#wait <= 0) {
      this.#wait = INTERVAL;
      if (this.#turn === 0) this.#observe();
      this.#look(this.#groups[this.#turn]!);
      this.#turn = (this.#turn + 1) % this.#groups.length;
    }
    if (rates.wave(this.#now) > 0) this.#waves(dt);
  }

  dispose(): void {
    for (const off of this.#off) off();
    for (const g of this.#groups) g.seats.clear();
  }

  #observe(): void {
    const e = this.#environment, now = this.#now;
    if (!e) return;
    now.month = e.date?.month ?? 5;
    now.hour = e.timeOfDay;
    now.night = e.night;
    now.wind = Math.hypot(e.wind.x, e.wind.z);
    now.rain = e.rain ?? 0;
    now.snow = e.snow;
  }

  #look(g: Group): void {
    const rate = rates[g.kind](this.#now), { eye } = this.#vfx.view;
    if (rate <= 0) return g.seats.clear();
    const count = g.kind === 'park' ? this.#scan(g, 14, (id) => PARKS.has(id), 0.5)
      : g.kind === 'manhole' ? this.#scan(g, 23, (id) => id === 'road', 0.12)
      : this.#places.nearest(g.kind, eye.x, eye.z, g.radius, g.near);
    g.seats.assign(g.near, count, rate);
  }

  /** One random point per grid cell, the same every time, kept where the ground is right. */
  #scan(g: Group, cell: number, fits: (ground: string) => boolean, share: number): number {
    const { eye } = this.#vfx.view, cx = Math.round(eye.x / cell), cz = Math.round(eye.z / cell), reach = Math.ceil(g.radius / cell), max = g.near.length / 3;
    let n = 0;
    // From the middle outwards: the nearest cells come first.
    for (let r = 0; r <= reach && n < max; r++) for (let i = -r; i <= r && n < max; i++) for (let j = -r; j <= r && n < max; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r || hash2(cx + i, cz + j, 9) > share) continue;
      const x = (cx + i + hash2(cx + i, cz + j, 1) - 0.5) * cell, z = (cz + j + hash2(cx + i, cz + j, 2) - 0.5) * cell;
      if (!fits(this.#world.groundAt(x, z).id)) continue;
      g.near[n * 3] = x;
      g.near[n * 3 + 1] = this.#world.surfaceHeight(x, z);
      g.near[n * 3 + 2] = z;
      n++;
    }
    return n;
  }

  /** Looks for a place where the wind pushes the sea against the land and lets a wave break there. */
  #waves(dt: number): void {
    this.#nextWave -= dt * rates.wave(this.#now);
    if (this.#nextWave > 0) return;
    const { eye } = this.#vfx.view, r = this.#rng, world = this.#world, wind = this.#environment!.wind, speed = Math.hypot(wind.x, wind.z) || 1;
    // A few tries per frame until one hits a shore.
    for (let i = 0; i < 4; i++) {
      const a = r.next() * Math.PI * 2, d = 6 + r.next() ** 0.7 * 110, x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d;
      if (!world.isWater(x, z) || world.isWater(x + (wind.x / speed) * 2.5, z + (wind.z / speed) * 2.5)) continue;
      this.#spot.x = x;
      this.#spot.z = z;
      this.#spot.y = this.#ctx.services.tryGet('water')?.heightAt(x, z) ?? 0;
      this.#up.x = (wind.x / speed) * 0.35;
      this.#up.z = (wind.z / speed) * 0.35;
      this.#vfx.wave(this.#spot, this.#up, r.range(0.6, 1.1) * Math.min(speed / 15, 1.5));
      this.#nextWave = r.range(0.4, 1.4);
      return;
    }
  }

  #celebrate(hour: number, day: number): void {
    const date = this.#environment?.date;
    const newYear = hour === 0 && date?.month === 1 && date.day === 1;
    // About one evening in twelve somebody has won.
    const match = hour === 22 && hash2(day, 2023) < 0.08;
    if (!newYear && !match) return;
    const { eye } = this.#vfx.view;
    let best: Point3 | undefined, nearest = STAGE_REACH;
    for (const [lat, lon] of STAGES) {
      const { x, z } = this.#world.toLocal([lat, lon]), d = Math.hypot(x - eye.x, z - eye.z);
      if (d > nearest || !this.#world.isWater(x, z)) continue;
      nearest = d;
      best = { x, y: 1, z };
    }
    if (best) this.#vfx.fireworks(best, newYear ? { seconds: 150 } : { seconds: 45, colors: CLUBS[Math.floor(hash2(day, 5) * CLUBS.length)]! });
  }
}
