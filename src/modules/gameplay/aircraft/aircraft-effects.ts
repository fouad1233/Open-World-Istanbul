import type { Point3, Vehicle, VfxHandle, VfxService, WaterService } from '@contracts';
import { clamp } from '@core/math/index.ts';
import { HelicopterController } from './helicopter-controller.ts';
import type { PlaneController } from './plane-controller.ts';

/** Height below which the air of a rotor stirs up dust and water, metres. */
const WASH = 9;

/** Dust and spray under a rotor, spray and wake of floats, rubber smoke of a touchdown. */
export class AircraftEffects {
  readonly #vehicle: Vehicle;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #stream: VfxHandle | null = null;
  #kind: 'dust' | 'spray' | null = null;
  #touched = true;

  constructor(vehicle: Vehicle) {
    this.#vehicle = vehicle;
  }

  /** `overWater` = what lies below, `near` = close enough to be seen. */
  update(craft: PlaneController | HelicopterController, vfx: VfxService | undefined, water: WaterService | undefined, overWater: boolean, near: boolean): void {
    const { id, position: p, yaw, def } = this.#vehicle, at = this.#at;
    at.x = p.x;
    at.z = p.z;
    at.y = p.y - Math.max(0, craft.height) + 0.1;
    let kind: 'dust' | 'spray' | null = null, rate = 0;
    if (craft instanceof HelicopterController) {
      rate = clamp(1 - craft.height / WASH, 0, 1) * clamp(craft.power * 1.4, 0, 1) * craft.rotor;
      kind = overWater ? 'spray' : 'dust';
    } else {
      const { floats, load } = craft.water, v = Math.abs(craft.speed);
      if (floats && load > 0.05) {
        if (v > 0.6) water?.addWake(id, at, yaw, craft.speed, def.dimensions.width * 0.28);
        rate = clamp((v - 6) / 14, 0, 1);
        kind = 'spray';
      }
      const touching = (craft.undercarriage?.load ?? 0) > 0.05;
      if (touching && !this.#touched && v > 18 && near) vfx?.burst('tire-smoke', at, { scale: clamp(def.dimensions.width / 12, 0.6, 3) });
      this.#touched = touching;
    }
    if (!near || rate < 0.05) kind = null;
    if (kind !== this.#kind) {
      this.dispose();
      this.#kind = kind;
      if (kind && vfx) this.#stream = vfx.emitter(kind, at, { rate, scale: clamp(def.dimensions.length / 5, 0.8, 4) });
    }
    this.#stream?.move(at);
    this.#stream?.setRate(rate);
  }

  dispose(): void {
    this.#stream?.stop();
    this.#stream = null;
    this.#kind = null;
  }
}
