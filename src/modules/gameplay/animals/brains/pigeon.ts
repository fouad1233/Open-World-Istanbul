/**
 * Pigeons live in flocks. On the ground every bird minds its own crumbs; a fright runs through the flock like a wave, all rise
 * together, follow one invisible leader around the square and come down again when it is quiet.
 */
import { clamp, TAU, type SeededRng } from '@core';
import type { Point3 } from '@contracts';
import type { Creature } from '../life/creature.ts';
import { danger, flat, fly, follow, halt, walk } from '../life/moving.ts';
import { likes } from '../life/food.ts';
import type { Morsel, Surroundings } from '../life/surroundings.ts';

/** Metres per second at which the fright spreads. */
const WAVE = 14;
/** Metres between two birds on the ground. */
const ELBOW = 0.3;

export class Flock {
  readonly birds: Creature[] = [];
  readonly centre: Point3;
  readonly rng: SeededRng;
  /** Radius of the crowd on the ground. */
  readonly spread: number;
  /** Where the birds in the air head for. */
  readonly leader: Point3;
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  airborne = false;
  #angle = 0;
  #side = 1;
  #circle = 25;
  #height = 14;
  #until = 0;
  /** Crumbs the whole flock has seen. */
  food: Morsel | null = null;
  /** Mean of the birds in the air, for keeping together. */
  readonly #mean: Point3 = { x: 0, y: 0, z: 0 };

  constructor(centre: Point3, spread: number, rng: SeededRng) {
    this.centre = { ...centre };
    this.leader = { ...centre };
    this.spread = spread;
    this.rng = rng;
  }

  /** Something frightening at a point: the nearest rise first. */
  alarm(x: number, z: number, now: number): void {
    if (!this.airborne) {
      this.#angle = Math.atan2(this.centre.z - z, this.centre.x - x) + Math.PI;
      this.#side = this.rng.chance(0.5) ? 1 : -1;
      this.#circle = this.rng.range(16, 30) + this.birds.length * 0.06;
      this.#height = this.rng.range(9, 17);
      Object.assign(this.leader, { x: this.centre.x + Math.cos(this.#angle + Math.PI) * 6, y: this.centre.y + 3, z: this.centre.z + Math.sin(this.#angle + Math.PI) * 6 });
    }
    this.airborne = true;
    this.#until = now + this.rng.range(11, 20);
    for (const b of this.birds) {
      if (b.mode === 'fly' || b.mode === 'escort') continue;
      if (b.mode === 'land') b.enter('fly', 0);
      else {
        b.enter('flee', flat(b, { x, z }) / WAVE + b.rng.next() * 0.25);
        b.whom = { x, y: 0, z };
      }
    }
  }

  update(dt: number, w: Surroundings): void {
    if (this.airborne) {
      this.#angle += (this.#side * 10.5 * dt) / this.#circle;
      const c = this.centre, r = this.#circle * (1 + 0.25 * Math.sin(this.#angle * 0.5 + this.#height)), l = this.leader, k = 1 - Math.exp(-dt * 2.5);
      const ease = (to: number, from: number): number => (to - from) * k;
      const mx = ease(c.x + Math.cos(this.#angle) * r, l.x), my = ease(c.y + this.#height + 3.5 * Math.sin(this.#angle * 1.7), l.y), mz = ease(c.z + Math.sin(this.#angle) * r, l.z);
      l.x += mx;
      l.y += my;
      l.z += mz;
      const v = this.velocity, s = 1 / Math.max(dt, 0.001);
      v.x = mx * s;
      v.y = my * s;
      v.z = mz * s;
      let n = 0;
      const m = this.#mean;
      m.x = m.y = m.z = 0;
      for (const b of this.birds) {
        if (b.mode !== 'fly') continue;
        m.x += b.position.x;
        m.y += b.position.y;
        m.z += b.position.z;
        n++;
      }
      if (n) {
        m.x /= n;
        m.y /= n;
        m.z /= n;
      }
      if (w.now > this.#until) this.#land(w);
    } else this.#forage(w);
  }

  #land(w: Surroundings): void {
    const p = w.player;
    // Not where somebody is running about right now.
    if (p?.onFoot && p.speed > 3 && Math.hypot(p.position.x - this.centre.x, p.position.z - this.centre.z) < this.spread + 4) {
      this.#until = w.now + 4;
      return;
    }
    this.airborne = false;
    for (const b of this.birds) {
      if (b.mode !== 'fly') continue;
      this.place(b, w);
      b.enter('land', 25);
      b.think = b.rng.next() * 2.5;
    }
  }

  /** A free place in the crowd: dense in the middle. */
  place(b: Creature, w: Surroundings): void {
    const at = this.food && this.food.left > 0 ? this.food : this.centre, wide = at === this.centre ? this.spread : 2.2;
    for (let i = 0; i < 6; i++) {
      const a = b.rng.next() * TAU, r = wide * b.rng.next() ** 0.85, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      if (i < 5 && (w.walkable(x, z) < 0.25 || !this.free(b, x, z))) continue;
      b.goal.x = x;
      b.goal.z = z;
      b.goal.y = w.ground(x, z, this.centre.y + 1);
      return;
    }
  }

  /** Nobody else stands there or is on the way there. */
  free(b: Creature, x: number, z: number): boolean {
    for (let i = 0; i < this.birds.length; i++) {
      const o = this.birds[i]!, dx = o.goal.x - x, dz = o.goal.z - z;
      if (o !== b && dx * dx + dz * dz < ELBOW * ELBOW) return false;
    }
    return true;
  }

  #forage(w: Surroundings): void {
    if (this.food && (this.food.left <= 0 || this.food.until < w.now)) this.food = null;
    if (this.food) return;
    for (const f of w.food) {
      if (f.left <= 0 || !likes('pigeon', f.item) || Math.hypot(f.x - this.centre.x, f.z - this.centre.z) > this.spread + 22 || w.water(f.x, f.z)) continue;
      this.food = f;
      for (const b of this.birds) if (b.mode === 'idle' || b.mode === 'rest') b.think = Math.min(b.think, b.rng.next() * 0.8);
      return;
    }
  }

  get mean(): Readonly<Point3> {
    return this.#mean;
  }
}

export function settlePigeon(c: Creature, w: Surroundings, flock: Flock): void {
  flock.place(c, w);
  Object.assign(c.position, c.goal);
  peck(c);
}

function peck(c: Creature): void {
  halt(c);
  Object.assign(c.goal, c.position);
  c.enter('idle', c.rng.range(0.8, 5));
  c.play(c.rng.weighted({ peck: 5, stand: 2.4, preen: 0.7, rest: 0.5 }), 0.25);
}

function rise(c: Creature, w: Surroundings, flock: Flock): void {
  const from = c.whom ?? flock.centre, a = Math.atan2(c.position.z - from.z, c.position.x - from.x) + c.rng.range(-0.7, 0.7);
  c.enter('fly', 0);
  c.velocity.x = Math.cos(a) * 3;
  c.velocity.z = Math.sin(a) * 3;
  c.velocity.y = 4 + c.rng.next() * 1.5;
  c.play('flap', 0.1, 8);
  if (c.rng.chance(0.12)) w.voice(c, 'animal.pigeon-wings', 0.9);
}

export function pigeonBrain(c: Creature, dt: number, w: Surroundings, flock: Flock): void {
  c.timer -= dt;
  switch (c.mode) {
    case 'flee':
      if (c.timer <= 0) rise(c, w, flock);
      return;
    case 'fly': {
      // Every bird keeps its own place in the cloud. The place drifts, and the ones behind turn later: the cloud seethes and
      // draws itself out in the curves.
      const [qx, qy, qz] = c.quirk, n = Math.sqrt(flock.birds.length) * 0.62, t = w.now * (0.5 + 0.3 * Math.abs(qy)) + qx * 7, late = 0.45 - 0.75 * (qz + 1) * 0.5, l = flock.leader, v = flock.velocity;
      const x = l.x + v.x * late + (qx * n + Math.sin(t) * 1.1) * (1 - 0.35 * Math.abs(qz));
      const y = l.y + v.y * 0.5 + qy * n * 0.38 + Math.sin(t * 1.3) * 0.5;
      const z = l.z + v.z * late + (qz * n + Math.cos(t * 0.9) * 1.1) * (1 - 0.35 * Math.abs(qx));
      const far = Math.hypot(x - c.position.x, y - c.position.y, z - c.position.z);
      fly(c, dt, x, y, z, clamp(8.5 + (far - 5) * 0.5, 7, 15));
      // Flaps nearly always; the whole flock glides for a moment when it turns.
      if (c.roll * c.roll > 0.2 && c.velocity.y < 0.5 && Math.sin(t * 2) > 0.2) c.play('glide', 0.2);
      else c.play('flap', 0.15, 6.4 + c.trust);
      if (!flock.airborne) {
        flock.place(c, w);
        c.enter('land', 25);
      }
      return;
    }
    case 'land': {
      const left = Math.hypot(c.goal.x - c.position.x, c.goal.y - c.position.y, c.goal.z - c.position.z), near = left < 4;
      // Some wait their turn in the air.
      if (c.think > 0) {
        c.think -= dt;
        fly(c, dt, flock.leader.x, flock.leader.y - 2, flock.leader.z, 8);
        c.play('flap', 0.2, 6.5);
        return;
      }
      fly(c, dt, c.goal.x, c.goal.y + (near ? 0 : Math.min(4, left * 0.22)), c.goal.z, near ? 4 : 9.5, near);
      c.play(near ? 'brake' : c.velocity.y < -1.5 ? 'glide' : 'flap', 0.22, near ? 7 : 6.5);
      if (left < 0.15 || c.timer <= 0) {
        Object.assign(c.position, c.goal);
        c.pitch = c.roll = 0;
        peck(c);
      }
      return;
    }
    case 'stroll':
      if (walk(c, dt, w) < 0.08 || c.timer <= 0) peck(c);
      break;
    default:
      follow(c, dt, w);
  }

  if ((c.think -= dt) > 0) return;
  c.think = 0.25 + c.rng.next() * 0.15;
  const m = danger(c, w.movers, 1.1, (k) => k.kind !== 'boat' && k.speed > 2.6) ?? danger(c, w.movers, 2.5, (k) => k.kind === 'dog' && k.speed > 1.8);
  if (m) return flock.alarm(m.x, m.z, w.now);
  const p = w.player;
  if (p && Math.abs(p.position.y - c.position.y) < 3) {
    const d = flat(c, p.position);
    if (p.speed > 3.2 && d < 3.6) return flock.alarm(p.position.x, p.position.z, w.now);
    // Somebody who walks only parts the crowd: a few hurried steps, no wings.
    if (d < 1.3 + p.speed * 0.25) {
      c.goal.x = c.position.x + ((c.position.x - p.position.x) / (d + 0.01)) * 1.4 + c.rng.range(-0.4, 0.4);
      c.goal.z = c.position.z + ((c.position.z - p.position.z) / (d + 0.01)) * 1.4 + c.rng.range(-0.4, 0.4);
      c.pace = 0.85;
      c.enter('stroll', 2.5);
      return;
    }
  }
  const food = flock.food;
  if (food && c.mode === 'idle' && flat(c, food) > 1.6 && c.rng.chance(0.6)) {
    flock.place(c, w);
    c.pace = 0.8;
    c.enter('stroll', 14);
    return;
  }
  if (c.timer > 0) return;
  if (food && flat(c, food) < 2.4 && c.rng.chance(0.1)) food.left -= 0.5;
  if (c.rng.chance(0.5)) {
    if (flat(c, flock.centre) > flock.spread) flock.place(c, w);
    else {
      const a = c.yaw + c.rng.range(-1.2, 1.2), r = c.rng.range(0.3, 1.4);
      c.goal.x = c.position.x - Math.sin(a) * r;
      c.goal.z = c.position.z - Math.cos(a) * r;
    }
    if (w.walkable(c.goal.x, c.goal.z) > 0.2 && flock.free(c, c.goal.x, c.goal.z)) {
      c.pace = c.rng.range(0.3, 0.5);
      c.enter('stroll', 5);
      return;
    }
  }
  peck(c);
  if (c.rng.chance(0.02)) w.voice(c, 'animal.pigeon', 0.6);
}
