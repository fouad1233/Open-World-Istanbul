import type { Point3, Vehicle, VfxHandle, VfxService, WaterService } from '@contracts';
import { clamp, lerp } from '@core/math/index.ts';

/** m/s at which the bow starts to throw water to the sides. */
const SPRAY_SPEED = 5;
const HARD_SLAM = 3.5;
/** The water draws the tip of a wake this many boat widths ahead of the point it is given. */
const WAKE_LEAD = 2;

/** Wake, bow spray and splashes of one boat, whoever moves it. */
export class BoatEffects {
  readonly #vehicle: Vehicle;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #spray: VfxHandle[] = [];

  constructor(vehicle: Vehicle) {
    this.#vehicle = vehicle;
  }

  /** `slam` = m/s with which the bow has hit the water since the last frame, `near` = close enough for drops. */
  update(water: WaterService | undefined, vfx: VfxService | undefined, slam: number, near: boolean): void {
    const { id, position: p, yaw, speed, def } = this.#vehicle, physics = def.physics;
    if (!water || physics.type !== 'boat') return;
    const v = Math.abs(speed), sin = Math.sin(yaw), cos = Math.cos(yaw), { length, beam } = physics;
    const place = (x: number, y: number, z: number): Point3 => {
      const at = this.#at;
      at.x = p.x + cos * x + sin * z;
      at.z = p.z - sin * x + cos * z;
      at.y = water.heightAt(at.x, at.z) + y;
      return at;
    };
    if (v > 0.4) {
      // A ship cuts the water with its stem, a planing hull touches it only from the middle aft.
      const tip = length * lerp(0.46, 0.05, physics.planing * clamp((v - 6) / 6, 0, 1));
      water.addWake(id, place(0, 0, (WAKE_LEAD * beam - tip) * (speed < 0 ? -1 : 1)), yaw, speed, beam);
    }

    if (!vfx) return;
    const rate = near ? clamp((v - SPRAY_SPEED) / 12, 0, 1) : 0;
    if (rate === 0) this.#stopSpray();
    else {
      const size = clamp(beam / 2.4, 0.5, 3);
      // Planing boats throw it up further aft than ships cut it.
      const z = -length * (physics.planing > 0.5 ? 0.12 : 0.42);
      for (const [i, side] of [-1, 1].entries()) {
        const at = place(side * beam * 0.5, 0.1, z);
        (this.#spray[i] ??= vfx.emitter('spray', at, { rate, scale: size })).move(at);
        this.#spray[i]!.setRate(rate);
      }
    }
    if (near && slam > HARD_SLAM) vfx.burst('splash', place(0, 0, -0.3 * length), { scale: clamp((slam * beam) / 12, 0.4, 3) });
  }

  #stopSpray(): void {
    if (!this.#spray.length) return;
    for (const s of this.#spray) s.stop();
    this.#spray = [];
  }

  dispose(): void {
    this.#stopSpray();
  }
}
