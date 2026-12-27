import type { AmbientVfxId } from '@contracts/ext/vfx.ts';
import type { Point3, VfxHandle, VfxId } from '@contracts';
import type { GlowLights, LightProbe } from './lamps.ts';
import { lasting, type Layer, type Recipe } from './recipes.ts';
import type { Birth, Spawner } from './spawner.ts';
import type { View } from './view.ts';

export interface EffectOptions {
  direction?: Point3;
  scale?: number;
  color?: string;
}

/** Height of what lies below a point. */
export type GroundQuery = (x: number, y: number, z: number) => number;

/** Bursts that happened outside the picture wait here in case the player turns round. */
const WAITING = 48;
/** An emitter looks at the light and the ground below it this often. */
const PROBE_SECONDS = 0.7;
/** Two emitted groups along the path of a fast emitter are never further apart than one frame of births. */
const MAX_BIRTHS = 60;

interface Waiting {
  recipe: Recipe | undefined;
  position: Point3;
  direction: Point3;
  scale: number;
  color: string | undefined;
  time: number;
}

const COMET_SMOKE: Layer = { style: 'soot', count: 1, life: [1.6, 3], size: [0.35, 0.7], speed: [0, 0.4], spread: 0, lift: [0, 0.5] };

/** Runs all effects: decides what is worth drawing, and when. */
export class Effects {
  detail = 1;
  onMark: (kind: 'scorch' | 'blood', position: Point3, size: number) => void = () => {};
  readonly #spawner: Spawner;
  readonly #view: View;
  readonly #probe: LightProbe;
  readonly #glow: GlowLights;
  readonly #ground: GroundQuery;
  readonly #sun: Point3;
  readonly #random: () => number;
  readonly #emitters: Emitter[] = [];
  readonly #waiting: Waiting[] = Array.from({ length: WAITING }, () => ({ recipe: undefined, position: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 }, scale: 1, color: undefined, time: 0 }));
  readonly #birth: Birth = { position: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 }, scale: 1, color: undefined, ground: 0, time: 0, detail: 1, lamps: { x: 0, y: 0, z: 0 }, sun: 1 };
  readonly #speed: Point3 = { x: 0, y: 0, z: 0 };
  #slot = 0;
  #now = 0;

  constructor(parts: { spawner: Spawner; view: View; probe: LightProbe; glow: GlowLights; ground: GroundQuery; sun: Point3; random: () => number }) {
    this.#spawner = parts.spawner;
    this.#view = parts.view;
    this.#probe = parts.probe;
    this.#glow = parts.glow;
    this.#ground = parts.ground;
    this.#sun = parts.sun;
    this.#random = parts.random;
  }

  get emitters(): number {
    return this.#emitters.length;
  }

  burst(recipe: Recipe, position: Point3, opts: EffectOptions = {}): void {
    const scale = opts.scale ?? 1;
    const w = this.#waiting[(this.#slot = (this.#slot + 1) % WAITING)]!;
    set(w.position, position);
    if (opts.direction) unit(w.direction, opts.direction);
    else setXyz(w.direction, 0, 1, 0);
    w.recipe = recipe;
    w.scale = scale;
    w.color = opts.color;
    w.time = this.#now;
    if (this.#view.distance(position) > recipe.reach * Math.sqrt(scale)) {
      w.recipe = undefined;
      return;
    }
    if (recipe.glow) this.#glow.light(recipe.glow, position, scale, this.#now);
    if (recipe.mark) this.onMark(recipe.mark.kind, position, recipe.mark.size * scale);
    if (this.#view.sees(position, radiusOf(recipe, scale))) this.#play(w);
  }

  emitter(id: VfxId | AmbientVfxId | Recipe, position: Point3, opts: { rate?: number; scale?: number; color?: string; direction?: Point3 } = {}): VfxHandle {
    const e = new Emitter(typeof id === 'string' ? lasting(id) : id, position, opts, (gone) => {
      const i = this.#emitters.indexOf(gone);
      if (i >= 0) this.#emitters.splice(i, 1);
      this.#glow.release(gone);
    });
    this.#emitters.push(e);
    return e;
  }

  update(now: number, dt: number): void {
    this.#now = now;
    for (const w of this.#waiting) {
      if (!w.recipe) continue;
      if (now - w.time > 12) w.recipe = undefined;
      else if (this.#view.sees(w.position, radiusOf(w.recipe, w.scale))) this.#play(w);
    }
    for (const e of this.#emitters) this.#emit(e, now, dt);
    this.#glow.update(now);
  }

  /** Starts again at time 0. Emitters stay. */
  clear(): void {
    for (const w of this.#waiting) w.recipe = undefined;
    for (const e of this.#emitters) {
      e.probeAt = 0;
      e.seen = false;
    }
    this.#now = 0;
    this.#glow.clear();
  }

  #play(w: Waiting): void {
    const recipe = w.recipe!, b = this.#birth;
    w.recipe = undefined;
    set(b.position, w.position);
    set(b.direction, w.direction);
    b.scale = w.scale;
    b.color = w.color;
    b.time = w.time;
    b.ground = this.#ground(w.position.x, w.position.y, w.position.z);
    b.sun = this.#probe.sunAt(w.position, this.#sun);
    this.#probe.lampsAt(w.position, b.lamps);
    b.detail = this.#detailAt(recipe, w.position, w.scale);
    // Bigger effects need more particles, but not in proportion.
    const amount = b.detail * Math.min(Math.max(w.scale, 0.3) ** 0.4, 1.8);
    for (const layer of recipe.layers) this.#spawner.spawn(layer, b, layer.count <= 2 ? layer.count : Math.round(layer.count * amount));
    for (let i = 0; i < (recipe.comets ?? 0) * b.detail; i++) {
      const a = this.#random() * Math.PI * 2, out = (4 + this.#random() * 8) * Math.sqrt(w.scale), s = this.#speed;
      setXyz(s, Math.cos(a) * out, (7 + this.#random() * 8) * Math.sqrt(w.scale), Math.sin(a) * out);
      this.#spawner.trail('comet', COMET_SMOKE, b, s, 1.1 + this.#random() * 0.9, w.scale, 15);
    }
  }

  #emit(e: Emitter, now: number, dt: number): void {
    const { recipe, scale, position } = e;
    const seen = e.rate > 0 && this.#view.distance(position) < recipe.reach * Math.sqrt(scale) && this.#view.sees(position, radiusOf(recipe, scale));
    if (!seen) {
      if (e.seen) this.#glow.release(e);
      e.seen = false;
      set(e.before, position);
      return;
    }
    const b = this.#birth;
    set(b.position, position);
    set(b.direction, e.direction);
    b.scale = scale;
    b.color = e.color;
    if (now > e.probeAt || !e.seen) {
      e.probeAt = now + PROBE_SECONDS * (0.7 + 0.6 * this.#random());
      e.ground = this.#ground(position.x, position.y, position.z);
      e.sun = this.#probe.sunAt(position, this.#sun);
      this.#probe.lampsAt(position, e.lamps);
    }
    b.ground = e.ground;
    b.sun = e.sun;
    set(b.lamps, e.lamps);
    b.detail = this.#detailAt(recipe, position, scale);
    if (recipe.glow) this.#glow.light(recipe.glow, position, scale * Math.min(e.rate, 1.5), now, e);
    const rate = recipe.pulse ? (((now + e.phase) % recipe.pulse.every) < recipe.pulse.seconds ? e.rate : 0) : e.rate;

    for (let i = 0; i < recipe.layers.length; i++) {
      const layer = recipe.layers[i]!, perSecond = layer.count * rate * b.detail;
      if (!this.#spawner.roomFor(layer.style)) continue;
      if (!e.seen) {
        // Comes into view: it has been burning all the time, so its older particles exist already.
        const life = (layer.life[0] + layer.life[1]) / 2, n = Math.min(Math.round(perSecond * life), 160);
        for (let k = 0; k < n; k++) {
          b.time = now - ((k + this.#random()) / n) * life;
          this.#spawner.spawn(layer, b, 1);
        }
        continue;
      }
      let due = e.due[i]! + perSecond * dt;
      const n = Math.min(Math.floor(due), MAX_BIRTHS);
      due -= Math.floor(due);
      e.due[i] = due;
      for (let k = 0; k < n; k++) {
        // Spread along the way since the last frame, or a fast car would leave separate balls of smoke.
        const t = (k + this.#random()) / n;
        setXyz(b.position, e.before.x + (position.x - e.before.x) * t, e.before.y + (position.y - e.before.y) * t, e.before.z + (position.z - e.before.z) * t);
        b.time = now - dt * (1 - t);
        this.#spawner.spawn(layer, b, 1);
      }
    }
    e.seen = true;
    set(e.before, position);
  }

  #detailAt(recipe: Recipe, p: Point3, scale: number): number {
    const far = this.#view.distance(p) / (recipe.reach * Math.sqrt(scale));
    return this.detail * Math.min(1, Math.max(1.15 - far, 0.25));
  }
}

class Emitter implements VfxHandle {
  readonly recipe: Recipe;
  readonly position: Point3 = { x: 0, y: 0, z: 0 };
  readonly before: Point3 = { x: 0, y: 0, z: 0 };
  readonly direction: Point3 = { x: 0, y: 1, z: 0 };
  readonly lamps: Point3 = { x: 0, y: 0, z: 0 };
  readonly scale: number;
  readonly color: string | undefined;
  /** Fractions of particles that are still owed, per layer. */
  readonly due: Float32Array;
  rate: number;
  ground = 0;
  sun = 1;
  probeAt = 0;
  /** Seconds that shift its rhythm against its neighbours. */
  readonly phase: number;
  seen = false;
  readonly #remove: (e: Emitter) => void;

  constructor(recipe: Recipe, position: Point3, opts: { rate?: number; scale?: number; color?: string; direction?: Point3 }, remove: (e: Emitter) => void) {
    this.recipe = recipe;
    this.scale = opts.scale ?? 1;
    this.color = opts.color;
    this.rate = opts.rate ?? 1;
    this.due = new Float32Array(recipe.layers.length);
    this.#remove = remove;
    this.phase = Math.abs(position.x * 0.37 + position.z * 0.73);
    if (opts.direction) unit(this.direction, opts.direction);
    set(this.position, position);
    set(this.before, position);
  }

  move(position: Point3): void {
    set(this.position, position);
  }

  setRate(rate: number): void {
    this.rate = Math.max(rate, 0);
  }

  stop(): void {
    this.#remove(this);
  }
}

/** Metres around the point that the effect can fill: big and long-lived things need more. */
function radiusOf(recipe: Recipe, scale: number): number {
  return (recipe.reach > 1000 ? 30 : recipe.reach > 400 ? 9 : 3) * Math.max(scale, 0.5);
}

function set(to: Point3, from: Point3): void {
  to.x = from.x;
  to.y = from.y;
  to.z = from.z;
}

function setXyz(to: Point3, x: number, y: number, z: number): void {
  to.x = x;
  to.y = y;
  to.z = z;
}

function unit(to: Point3, from: Point3): void {
  const l = Math.hypot(from.x, from.y, from.z);
  if (l < 1e-6) setXyz(to, 0, 1, 0);
  else setXyz(to, from.x / l, from.y / l, from.z / l);
}
