import type { Rng, WeatherId } from '@contracts';
import { approach, smoothstep } from '@core';
import { nextWeather, type Step } from './cycle.ts';
import { LOOKS, mixLooks, type WeatherLook } from './looks.ts';

/** Real seconds for a change of weather unless the caller says otherwise. */
const CHANGE_SECONDS = 50;
/** A weather chosen by a script or a cheat stays this many game hours before the cycle takes over again. */
const HOLD_HOURS = 12;
/** Seconds to full at full rain or snowfall, and seconds to vanish again. */
const SOAK = 45, DRY = 260, SETTLE = 150, MELT = 320;

/** Current look of the weather, the change to the next one, and what stays on the ground. */
export class Weather {
  id: WeatherId;
  auto = true;
  readonly look: WeatherLook;
  wetness = 0;
  snow = 0;
  next: Step;
  /** Called when the kind of weather changes, before the picture follows. */
  onChange: (id: WeatherId) => void = () => {};

  readonly #rng: Rng;
  readonly #from: WeatherLook;
  #progress = 1;
  #seconds = 1;
  /** Game hours until `next` starts. */
  #hoursLeft: number;

  constructor(start: WeatherId, rng: Rng) {
    this.id = start;
    this.#rng = rng;
    this.look = { ...LOOKS[start] };
    this.#from = { ...LOOKS[start] };
    this.#hoursLeft = rng.range(6, 12);
    this.next = { weather: start, hours: 6 };
  }

  get hoursLeft(): number {
    return this.#hoursLeft;
  }

  get changing(): boolean {
    return this.#progress < 1;
  }

  /** Draws the plan for what comes after the current weather. */
  plan(month: number, hour: number): void {
    this.next = nextWeather(this.id, month, (hour + this.#hoursLeft) % 24, this.#rng);
  }

  /** `seconds = 0` jumps, including wet streets and settled snow. */
  set(id: WeatherId, seconds = CHANGE_SECONDS): void {
    this.#hoursLeft = HOLD_HOURS;
    this.#start(id, seconds);
  }

  #start(id: WeatherId, seconds: number): void {
    const changed = id !== this.id;
    this.id = id;
    Object.assign(this.#from, this.look);
    this.#seconds = seconds;
    this.#progress = seconds > 0 ? 0 : 1;
    if (seconds <= 0) {
      Object.assign(this.look, LOOKS[id]);
      this.wetness = this.look.rain > 0 ? 1 : this.look.mist > 0.005 ? 0.35 : 0;
      this.snow = this.look.snow > 0 ? 0.9 : 0;
    }
    if (changed) this.onChange(id);
  }

  /** `dt` real seconds, `hours` game hours that passed, `warmth` 0..1: the sun dries and melts. */
  update(dt: number, hours: number, warmth: number, month: number, hour: number): void {
    if (this.#progress < 1) {
      this.#progress = Math.min(1, this.#progress + dt / this.#seconds);
      if (this.#progress < 1) mixLooks(this.#from, LOOKS[this.id], smoothstep(0, 1, this.#progress), this.look);
      else Object.assign(this.look, LOOKS[this.id]);
    }
    if (this.auto && hours > 0) {
      this.#hoursLeft -= hours;
      if (this.#hoursLeft <= 0) {
        const { weather, hours: stay } = this.next;
        this.#hoursLeft = stay;
        if (weather !== this.id) this.#start(weather, CHANGE_SECONDS);
        this.plan(month, hour);
      }
    }
    const { rain, snow, wind, mist } = this.look;
    const damp = mist > 0.005 ? 0.35 : 0;
    const melting = this.snow > 0.02 && snow < 0.05 ? 0.5 : 0;
    const target = Math.max(rain > 0.02 ? 1 : 0, damp, melting);
    if (target > this.wetness) this.wetness = approach(this.wetness, target, (dt / SOAK) * Math.max(rain, 0.25));
    else this.wetness = approach(this.wetness, target, (dt / DRY) * (0.5 + warmth + wind / 20));
    if (snow > 0.02) this.snow = approach(this.snow, 1, (dt / SETTLE) * snow);
    else this.snow = approach(this.snow, 0, (dt / MELT) * (0.6 + warmth + rain * 2));
  }
}
