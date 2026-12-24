import type { GameContext, ModelInstance, Vec3 } from '@contracts';
import '@contracts/ext/combat.ts';
import { buildModel } from '@kit/model/index.ts';

const DEEP = 0.45, STEP = 4;

/** A chain with steel teeth across the lane. Takes the air out of every wheel that crosses it, whoever drives. */
export class SpikeStrip {
  readonly #ctx: GameContext;
  readonly #at: Vec3;
  readonly #c: number;
  readonly #s: number;
  readonly #half: number;
  readonly #model: ModelInstance | null = null;
  #live = true;

  constructor(ctx: GameContext, at: Vec3, yaw: number, width: number) {
    this.#ctx = ctx;
    this.#at = at;
    this.#c = Math.cos(yaw);
    this.#s = Math.sin(yaw);
    this.#half = width / 2;
    const { services } = ctx, scene = services.tryGet('render')?.scene, wide = Math.round(width * 2) / 2;
    if (!scene) return;
    this.#model = services.tryGet('models')?.instantiate(`wanted/spikes-${wide}`, () => buildModel((b) => {
      const n = Math.round(wide / 0.14);
      b.mat('rubber', '#1c1d20').box(wide, 0.018, 0.3, { y: 0.012 });
      b.mat('metal-painted', '#e5b52a').box(0.16, 0.05, 0.36, { x: -wide / 2 }).box(0.16, 0.05, 0.36, { x: wide / 2 });
      b.mat('chrome');
      for (let i = 0; i < n; i++) for (const z of [-0.09, 0.05]) b.at({ x: -wide / 2 + 0.12 + i * 0.14, y: 0.02, z: z + (i % 2) * 0.05, rx: i % 2 ? 0.35 : -0.35 }, (c) => c.cone(0.012, 0.085, { segments: 4 }));
    }, { seed: 'spikes' })) ?? null;
    if (!this.#model) return;
    this.#model.root.position.set(...(at as [number, number, number]));
    this.#model.root.rotation.y = yaw;
    scene.add(this.#model.root);
  }

  update(dt: number): void {
    if (!this.#live) return;
    const { services } = this.#ctx, [x, y, z] = this.#at, combat = services.tryGet('combat');
    for (const v of services.tryGet('vehicles')?.all ?? []) {
      const dx = v.position.x - x, dz = v.position.z - z;
      if (dx * dx + dz * dz > (this.#half + 6) ** 2 || Math.abs(v.position.y - y) > 2 || Math.abs(v.speed) < 1 || v.mode === 'parked') continue;
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw), step = Math.abs(v.speed) * dt;
      v.def.wheels.forEach((w, i) => {
        const [wx, , wz] = w.position, px = dx + wx * c + wz * s, pz = dz - wx * s + wz * c, across = px * this.#c - pz * this.#s, along = px * this.#s + pz * this.#c;
        // A fast wheel would jump over the strip between two frames.
        if (Math.abs(across) < this.#half && Math.abs(along) < Math.min(DEEP + step / 2, STEP)) combat?.puncture?.(v, i);
      });
    }
  }

  /** Pulled aside. */
  roll(): void {
    this.#live = false;
    if (this.#model) this.#model.root.visible = false;
  }

  dispose(): void {
    this.#live = false;
    this.#model?.root.removeFromParent();
    this.#model?.dispose();
  }
}
