/** Health, armour, breath, stamina and hunger. Numbers only. */
import type { DamageInfo } from '@contracts';
import { clamp } from '@core';

/** Seconds until a full stomach is empty: about an hour and a quarter of play. */
const FASTING = 4500;
const SPRINT_SECONDS = 24, REST_SECONDS = 9, BREATH_SECONDS = 28;
/** Health comes back by itself up to this share, a while after the last blow, unless the player starves. */
const HEALS_TO = 0.6, HEALS_AFTER = 7, HEALS_PER_SECOND = 1.6;
export const HUNGRY = 0.7, STARVING = 0.92;

export type Effort = 'rest' | 'walk' | 'sprint';

export class Vitals {
  health = 100;
  maxHealth = 100;
  armor = 0;
  stamina = 1;
  hunger = 0.12;
  /** 1 = full lungs. */
  breath = 1;
  /** Out of breath: no sprint until some stamina is back. */
  exhausted = false;
  #calm = 0;
  #rested = 0;

  get weak(): boolean {
    return this.hunger >= STARVING;
  }

  /** Damage from drowning in this step, 0 most of the time. */
  tick(dt: number, effort: Effort, underWater: boolean): number {
    this.hunger = Math.min(1, this.hunger + (dt / FASTING) * (effort === 'sprint' ? 2 : 1));
    this.#calm += dt;
    if (effort === 'sprint') {
      this.#rested = 0;
      this.stamina = Math.max(0, this.stamina - (dt / SPRINT_SECONDS) * (this.weak ? 2 : 1));
      if (this.stamina === 0) this.exhausted = true;
    } else {
      this.#rested += dt;
      if (this.#rested > 0.7) this.stamina = Math.min(1, this.stamina + (dt / REST_SECONDS) * (this.weak ? 0.5 : 1) * (effort === 'rest' ? 1.4 : 1));
      if (this.stamina > 0.22) this.exhausted = false;
    }
    const limit = this.maxHealth * HEALS_TO;
    if (this.#calm > HEALS_AFTER && this.health > 0 && this.health < limit && !this.weak) this.health = Math.min(limit, this.health + HEALS_PER_SECOND * dt);

    this.breath = underWater ? Math.max(0, this.breath - dt / BREATH_SECONDS) : Math.min(1, this.breath + dt / 3);
    // Slowly: there is time to come up again.
    return underWater && this.breath === 0 ? 7 * dt : 0;
  }

  /** Takes the armour into account; returns what the body lost. */
  hurt(amount: number, type: DamageInfo['type']): number {
    this.#calm = 0;
    if (type === 'bullet' || type === 'melee' || type === 'explosion') {
      const caught = Math.min(this.armor, amount * 0.75);
      this.armor -= caught;
      amount -= caught;
    }
    const before = this.health;
    this.health = clamp(before - amount, 0, this.maxHealth);
    return before - this.health;
  }

  heal(amount: number): void {
    this.health = clamp(this.health + amount, 0, this.maxHealth);
  }

  /** After a night in hospital. */
  reset(): void {
    this.health = this.maxHealth;
    this.armor = 0;
    this.stamina = this.breath = 1;
    this.exhausted = false;
    this.hunger = Math.min(this.hunger, 0.35);
  }
}

/** Speed in m/s at touch-down. A storey and a half is free, twenty metres kill. */
export function fallDamage(speed: number): number {
  return speed <= 11.5 ? 0 : ((speed - 11.5) / 12.5) ** 1.4 * 100;
}

/** Water is kinder: a dive from the Galata Bridge is fun, from the Bosphorus Bridge it is not. */
export function diveDamage(speed: number): number {
  return speed <= 28 ? 0 : ((speed - 28) / 14) * 100;
}
