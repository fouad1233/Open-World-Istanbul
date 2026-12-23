import type { Vehicle, VfxHandle, VfxId, VfxService } from '@contracts';
import { clamp } from '@core';
import { SURFACES } from './surfaces.ts';
import type { Wheel } from './wheel.ts';

interface Trail {
  id: VfxId;
  color?: string;
  handle: VfxHandle;
  /** Seconds without anything to show. */
  idle: number;
}

/** Marks, smoke, dust and spray behind the wheels of one vehicle. */
export class TyreEffects {
  readonly #vfx: VfxService;
  readonly #vehicle: Vehicle;
  readonly #wheels: readonly Wheel[];
  readonly #trails: Array<Trail | null>;

  constructor(vfx: VfxService, vehicle: Vehicle, wheels: readonly Wheel[]) {
    this.#vfx = vfx;
    this.#vehicle = vehicle;
    this.#wheels = wheels;
    this.#trails = wheels.map(() => null);
  }

  update(dt: number, speed: number, wetness: number, visible: boolean): void {
    const v = Math.abs(speed);
    for (let i = 0; i < this.#wheels.length; i++) {
      const w = this.#wheels[i]!, feel = SURFACES[w.surface], show = visible && w.grounded;
      // Speed of the rubber over the ground: a locked wheel at walking pace neither smokes nor marks.
      const rub = show ? Math.abs(w.omega * w.spec.def.radius - speed) + (w.slip > 1 ? v * 0.12 : 0) : 0;
      if (show && !feel.loose && w.slip > 1.1 && rub > 0.8) {
        this.#vfx.skid(this.#vehicle.id * 16 + i, w.point, w.spec.def.width, clamp((w.slip - 0.9) * 0.5, 0.15, 1) * (1 - 0.7 * wetness) * clamp(w.load / (w.spec.mass * 9.81), 0.3, 1));
      }
      let id: VfxId | null = null, rate = 0;
      if (show && feel.loose) {
        id = 'dust';
        rate = clamp((v - 3) / 14 + rub / 8, 0, 1) * (1 - 0.8 * wetness);
      } else if (show && wetness > 0.35) {
        id = 'spray';
        rate = clamp((v - 6) / 20, 0, 1) * wetness;
      } else if (show && w.slip > 1.8 && rub > 2) {
        id = 'tire-smoke';
        rate = clamp((w.slip - 1.6) / 5, 0.1, 1) * clamp(rub / 9, 0.2, 1);
      }
      this.#trail(i, dt, id, rate > 0.03 ? rate : 0, feel.dust);
    }
  }

  #trail(i: number, dt: number, id: VfxId | null, rate: number, color: string | undefined): void {
    let t = this.#trails[i];
    if (t && (rate === 0 || t.id !== id || t.color !== (id === 'dust' ? color : undefined))) {
      t.handle.setRate(0);
      t.idle += dt;
      if (t.idle > 1 || rate > 0) {
        t.handle.stop();
        t = this.#trails[i] = null;
      }
    }
    if (rate === 0 || id === null) return;
    const at = this.#wheels[i]!.point;
    if (!t) {
      const tint = id === 'dust' ? color : undefined;
      t = this.#trails[i] = { id, color: tint, idle: 0, handle: this.#vfx.emitter(id, at, { rate, scale: clamp(this.#wheels[i]!.spec.def.radius / 0.33, 0.6, 1.6), ...(tint ? { color: tint } : {}) }) };
    }
    t.idle = 0;
    t.handle.move(at);
    t.handle.setRate(rate);
  }

  dispose(): void {
    for (const t of this.#trails) t?.handle.stop();
    this.#trails.fill(null);
  }
}
