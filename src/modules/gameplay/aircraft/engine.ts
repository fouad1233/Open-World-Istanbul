import { approach, damp } from '@core/math/index.ts';

/** Health of the vehicle below which the engine coughs, and stops for good. */
const COUGHS = 420;
const DEAD = 200;

/** Throttle lever that stays where it is put, and an engine that follows it. */
export class AircraftEngine {
  /** 0..1 as set by the pilot. */
  lever = 0;
  /** 0..1 as delivered. */
  power = 0;
  failed = false;
  readonly #jet: boolean;
  #time = 0;

  constructor(jet: boolean) {
    this.#jet = jet;
  }

  /** `more` and `less` 0..1 move the lever; `running` = switched on. */
  step(more: number, less: number, running: boolean, health: number, dt: number): void {
    this.#time += dt;
    this.lever = Math.min(1, Math.max(0, this.lever + (more - less) * 0.6 * dt));
    if (health < DEAD) this.failed = true;
    else if (health > COUGHS) this.failed = false;
    let wanted = running && !this.failed ? this.lever : 0;
    if (health < COUGHS && Math.sin(this.#time * 5.1) + Math.sin(this.#time * 2.3) > 0.7) wanted *= 0.25;
    this.power = this.#jet ? approach(this.power, wanted, 0.35 * dt) : damp(this.power, wanted, 3.5, dt);
  }

  /** Shaft speed for sound and instruments. */
  rpm(running: boolean, speedShare: number): number {
    if (!running && this.power < 0.02) return 0;
    const share = this.failed ? 0.2 * speedShare : 0.27 + 0.63 * this.power + 0.1 * speedShare;
    return share * (this.#jet ? 15000 : 2700);
  }
}
