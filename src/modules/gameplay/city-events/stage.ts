/** Everything a scene puts into the world goes through here, so that one call takes it all away again. */
import type { AnimationId, GameContext, ModelInstance, Npc, Rng, SoundHandle, Vec3, Vehicle, VfxId } from '@contracts';
import type { ModelBuilder } from '@kit/model/index.ts';
import { buildModel } from '@kit/model/index.ts';
import '@contracts/ext/vfx.ts';

export interface PersonOptions {
  /** Added to the direction towards the origin of the scene, radians. */
  turn?: number;
  anim?: AnimationId;
  hold?: string;
}

export interface SoundAt { right?: number; forward?: number; up?: number; volume?: number; loop?: boolean; ref?: number }

export class Stage {
  readonly ctx: GameContext;
  readonly at: Vec3;
  /** Forward of the scene, `rotation.y`. */
  readonly yaw: number;
  readonly rng: Rng;
  #ended = false;
  readonly #undo: Array<() => void> = [];
  readonly #timers: Array<{ left: number; every: number; run: () => void }> = [];

  constructor(ctx: GameContext, at: Vec3, yaw: number, rng: Rng) {
    this.ctx = ctx;
    this.at = at;
    this.yaw = yaw;
    this.rng = rng;
  }

  get ended(): boolean {
    return this.#ended;
  }

  /** World position of a point of the scene: metres to the right and forward of its origin, on the ground. */
  pos(right: number, forward: number, up = 0): Vec3 {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const x = this.at[0] + c * right - s * forward, z = this.at[2] - s * right - c * forward;
    return [x, (this.ctx.services.tryGet('world')?.surfaceHeight(x, z, this.at[1] + 2) ?? this.at[1]) + up, z];
  }

  /** `rotation.y` that makes something at (right, forward) look at the point (to, ahead). */
  facing(right: number, forward: number, to = 0, ahead = 0): number {
    return this.yaw + Math.atan2(-(to - right), ahead - forward);
  }

  person(archetype: string, right: number, forward: number, o: PersonOptions = {}): Npc | null {
    const npcs = this.ctx.services.tryGet('npcs');
    if (!npcs || this.#ended) return null;
    const npc = npcs.spawn({ archetype, position: this.pos(right, forward), yaw: this.facing(right, forward) + (o.turn ?? 0), persistent: true, tags: ['city-event'] });
    if (o.anim) npc.command({ type: 'animate', animation: o.anim, seconds: 3600 });
    if (o.hold) npc.handle.hold(o.hold);
    this.#undo.push(() => npcs.despawn(npc));
    return npc;
  }

  /** People on an arc around the origin, looking at it; angle 0 = the near side (towards -forward). */
  crowd(count: number, radius: number, archetypes: readonly string[], anims: readonly AnimationId[], sweep = Math.PI * 1.3): void {
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count - 1) - 0.5) * sweep, r = radius + this.rng.range(-0.5, 0.9);
      this.person(this.rng.pick(archetypes), Math.sin(a) * r, -Math.cos(a) * r, { anim: this.rng.pick(anims) });
    }
  }

  /** `turn` added to the scene's forward. The player's own car is never taken away. */
  async car(id: string, right: number, forward: number, o: { turn?: number; color?: string; mode?: 'parked' | 'kinematic' } = {}): Promise<Vehicle | null> {
    const vehicles = this.ctx.services.tryGet('vehicles');
    if (!vehicles?.catalogue.has(id) || this.#ended) return null;
    const car = await vehicles.spawn(id, { position: this.pos(right, forward, 0.3), yaw: this.yaw + (o.turn ?? 0), color: o.color, mode: o.mode ?? 'parked', tags: ['city-event'] });
    const remove = (): void => { if (this.ctx.services.tryGet('player')?.vehicle !== car) vehicles.despawn(car); };
    if (this.#ended) {
      remove();
      return null;
    }
    this.#undo.push(remove);
    return car;
  }

  /** A model of this scene, standing on the ground (or `up` above it) and turned by `turn`. */
  thing(key: string, draw: (b: ModelBuilder) => void, right: number, forward: number, turn = 0, up = 0): ModelInstance | null {
    const models = this.ctx.services.tryGet('models'), scene = this.ctx.services.tryGet('render')?.scene;
    if (!models || !scene || this.#ended) return null;
    const instance = models.instantiate(`city-events/${key}`, () => buildModel(draw, { seed: key }));
    instance.root.position.set(...this.pos(right, forward, up));
    instance.root.rotation.y = this.yaw + turn;
    scene.add(instance.root);
    this.#undo.push(() => { instance.root.removeFromParent(); instance.dispose(); });
    return instance;
  }

  sound(id: string, o: SoundAt = {}): SoundHandle | null {
    const audio = this.ctx.services.tryGet('audio');
    if (!audio?.has(id) || this.#ended) return null;
    const p = this.pos(o.right ?? 0, o.forward ?? 0, o.up ?? 1.6);
    const loop = o.loop ?? false;
    const handle = audio.play(id, { position: { x: p[0], y: p[1], z: p[2] }, volume: o.volume ?? 1, loop, bus: 'ambience', refDistance: o.ref ?? 12 });
    if (loop) this.#undo.push(() => handle.stop(1));
    return handle;
  }

  light(right: number, forward: number, up: number, color: string, intensity: number, range: number): void {
    const light = this.ctx.services.tryGet('lights')?.add({ position: this.pos(right, forward, up), color, intensity, range, when: 'always' });
    if (light) this.#undo.push(() => light.remove());
  }

  burst(id: VfxId, right: number, forward: number, up: number, color?: string, scale = 1): void {
    const p = this.pos(right, forward, up);
    this.ctx.services.tryGet('vfx')?.burst(id, { x: p[0], y: p[1], z: p[2] }, { color, scale });
  }

  /** Runs after the scene was cleared away too: for what must be put back. */
  undo(run: () => void): void {
    this.#undo.push(run);
  }

  every(seconds: number, run: () => void, first = seconds): void {
    this.#timers.push({ left: first, every: seconds, run });
  }

  /** Once, after `seconds`. */
  after(seconds: number, run: () => void): void {
    const timer = { left: seconds, every: Infinity, run };
    this.#timers.push(timer);
  }

  update(dt: number): void {
    for (const t of this.#timers) if ((t.left -= dt) <= 0) {
      t.left = t.every;
      t.run();
    }
  }

  end(): void {
    if (this.#ended) return;
    this.#ended = true;
    this.#timers.length = 0;
    // Last in, first out; one broken clean-up must not keep the rest in the world.
    for (const undo of this.#undo.splice(0).reverse()) {
      try {
        undo();
      } catch (error) {
        this.ctx.log('city-events').warn('clean-up failed', error);
      }
    }
  }
}
