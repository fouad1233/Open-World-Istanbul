import type { Point3, Rng } from '@contracts';
import { clamp } from '@core';
import { packColor, packLight, srgbToLinear } from '../particles/color.ts';
import { F, positionAt } from '../particles/motion.ts';
import type { ParticlePool } from '../particles/pools.ts';
import { STYLE_INDEX, STYLES, type Pool, type StyleId } from '../particles/styles.ts';
import type { Layer } from './recipes.ts';

/** Where and how a group of particles is born. One object is reused for every call. */
export interface Birth {
  position: Point3;
  /** Unit vector. */
  direction: Point3;
  scale: number;
  color: string | undefined;
  /** Height where things land. */
  ground: number;
  /** Moment of the effect; may lie in the past when it comes into view late. */
  time: number;
  /** Share of the full number of particles, 0..1. */
  detail: number;
  /** Light of lamps at the place, and share of the sun. */
  lamps: Point3;
  sun: number;
}

/** Turns recipe layers into particles: the only place that writes into the pools. */
export class Spawner {
  readonly wind: Point3 = { x: 0, y: 0, z: 0 };
  /** Emitters leave this share of the pool to bursts, so an explosion always has room. */
  static readonly RESERVE = 0.25;

  readonly #pools: Record<Pool, ParticlePool>;
  readonly #rng: Rng;
  readonly #table: Float32Array;
  readonly #colors = new Map<string, number>();
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };

  constructor(pools: Record<Pool, ParticlePool>, table: Float32Array, rng: Rng) {
    this.#pools = pools;
    this.#table = table;
    this.#rng = rng;
  }

  /** Is there room for effects that are not important? */
  roomFor(style: StyleId): boolean {
    const pool = this.#pools[STYLES[style].pool];
    return pool.live < pool.capacity * (1 - Spawner.RESERVE);
  }

  /** `count` particles, each born `delay` after `birth.time`. */
  spawn(layer: Layer, birth: Birth, count: number): void {
    // A particle at reduced detail is a little larger: the cloud keeps its volume.
    const grow = birth.detail < 1 ? (1 / Math.max(birth.detail, 0.2)) ** 0.35 : 1;
    for (let i = 0; i < count; i++) this.#one(layer, birth, birth.time + this.#range(layer.delay), grow);
  }

  /** A burning piece that is thrown and drags `count` puffs of smoke along its path. Rockets use it too. */
  trail(head: StyleId, puff: Layer, birth: Birth, speed: Point3, seconds: number, size: number, count: number): void {
    const flying = this.#pools.streak, o = flying.claim(), r = this.#rng;
    if (o < 0) return;
    this.#write(flying, o, head, birth, birth.position, speed, birth.time, seconds, size);
    flying.commit();
    const pool = this.#pools[STYLES[puff.style].pool], still = this.#still;
    for (let i = 0; i < count; i++) {
      const t = ((i + r.next()) / count) * seconds, at = positionAt(this.#table, flying.data, o, t, this.#at);
      if (at.y < birth.ground) return;
      const q = pool.claim();
      if (q < 0) return;
      // The trail gets thinner while the fire dies.
      const fade = 1 - (0.6 * i) / count, v = this.#range(puff.speed);
      still.x = r.range(-v, v);
      still.y = this.#range(puff.lift);
      still.z = r.range(-v, v);
      this.#write(pool, q, puff.style, birth, at, still, birth.time + t, this.#range(puff.life) * fade, this.#range(puff.size) * birth.scale * fade);
      pool.commit();
    }
  }

  readonly #still: Point3 = { x: 0, y: 0, z: 0 };
  readonly #place: Point3 = { x: 0, y: 0, z: 0 };
  readonly #speed: Point3 = { x: 0, y: 0, z: 0 };

  #one(layer: Layer, birth: Birth, time: number, grow: number): void {
    const pool = this.#pools[STYLES[layer.style].pool], o = pool.claim();
    if (o < 0) return;
    const r = this.#rng, scale = birth.scale, root = Math.sqrt(scale), place = this.#place, speed = this.#speed, d = birth.direction;

    // Even distribution on the sphere, pulled towards the direction.
    const up = r.range(-1, 1), a = r.next() * Math.PI * 2, side = Math.sqrt(1 - up * up);
    const sx = side * Math.cos(a), sz = side * Math.sin(a), spread = layer.spread;
    let x = d.x * (1 - spread) + sx * spread, y = d.y * (1 - spread) + up * spread, z = d.z * (1 - spread) + sz * spread;
    if (layer.ring) {
      x = Math.cos(a);
      y = up * spread;
      z = Math.sin(a);
    }
    const length = Math.hypot(x, y, z) || 1, v = (this.#range(layer.speed) * root) / length;
    speed.x = x * v;
    speed.y = y * v + this.#range(layer.lift) * root;
    speed.z = z * v;
    // On the ground nothing flies downwards.
    if (layer.flat && speed.y < 0) speed.y = -speed.y;

    const out = (layer.radius ?? 0) * scale * Math.cbrt(r.next()), b = r.next() * Math.PI * 2, h = r.range(-1, 1), ring = Math.sqrt(1 - h * h);
    place.x = birth.position.x + Math.cos(b) * ring * out;
    place.y = birth.position.y + (layer.flat ? 0 : h * out) + (layer.above ?? 0) * scale;
    place.z = birth.position.z + Math.sin(b) * ring * out;
    if (layer.style === 'firefly') place.y += r.next() * 1.8;

    this.#write(pool, o, layer.style, birth, place, speed, time, this.#range(layer.life) * (0.6 + 0.4 * Math.min(root, 2.5)), this.#range(layer.size) * scale ** ((STYLES[layer.style] as { grain?: number }).grain ?? 1) * grow);
    const color = layer.tinted ? birth.color ?? layer.colors?.[Math.floor(r.next() * layer.colors.length)] : undefined;
    if (color) pool.data[o + F.color] = this.#packed(color);
    pool.commit();
  }

  #write(pool: ParticlePool, o: number, style: StyleId, birth: Birth, at: Point3, speed: Point3, time: number, life: number, size: number): void {
    const p = pool.data, share = STYLES[style] as { wind?: number };
    p[o] = at.x;
    p[o + 1] = at.y;
    p[o + 2] = at.z;
    p[o + F.birth] = time;
    p[o + F.vx] = speed.x;
    p[o + F.vy] = speed.y;
    p[o + F.vz] = speed.z;
    p[o + F.life] = life;
    p[o + F.size] = size;
    // The seed never reaches 1, or rounding would make it the next style.
    p[o + F.style] = STYLE_INDEX[style] + 0.01 + this.#rng.next() * 0.98;
    p[o + F.ground] = birth.ground;
    p[o + F.color] = 0xffffff;
    // The wind of the moment of birth: a later gust must not tear the whole cloud sideways.
    p[o + F.windX] = this.wind.x * (share.wind ?? 0);
    p[o + F.windZ] = this.wind.z * (share.wind ?? 0);
    p[o + F.light] = packLight(birth.lamps.x, birth.lamps.y, birth.lamps.z, birth.sun);
    p[o + F.opacity] = 1;
  }

  #range(r: readonly [number, number] | undefined): number {
    return r ? r[0] + (r[1] - r[0]) * this.#rng.next() : 0;
  }

  #packed(color: string): number {
    let v = this.#colors.get(color);
    if (v === undefined) {
      const [r, g, b] = srgbToLinear(color);
      this.#colors.set(color, (v = packColor(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1))));
    }
    return v;
  }
}
