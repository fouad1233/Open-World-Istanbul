const KILOS = 74;

/** Distance, pace and energy of a run. */
export class Run {
  metres = 0;
  calories = 0;
  moving = false;
  #speed = 0;

  step(metres: number, dt: number, onFoot: boolean): void {
    const speed = dt > 0 ? metres / dt : 0;
    // A teleport or a tram is no sport.
    if (!onFoot || speed > 12) return;
    this.#speed += (speed - this.#speed) * Math.min(1, dt * 1.5);
    this.moving = this.#speed > 0.6;
    this.metres += metres;
    // Running costs about 1 kcal per kilogram and kilometre, walking half of it.
    this.calories += (metres / 1000) * KILOS * (speed > 2.2 ? 1.03 : 0.55);
  }

  /** `5:20`, minutes for a kilometre. */
  get pace(): string {
    if (this.#speed < 0.6) return '-:--';
    const seconds = Math.round(1000 / this.#speed);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  /** The unit of Istanbul: 275 kcal. */
  get simits(): string {
    return (this.calories / 275).toFixed(1);
  }
}
