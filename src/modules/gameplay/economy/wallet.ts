import type { EconomyService } from '@contracts';
import type { MoneyMovement } from '@contracts/ext/economy.ts';

const HISTORY = 50;
/** Far above every price and still exact as a whole number after adding. */
const MAX_MONEY = 1e12;

/** Whole lira. Nonsense amounts (NaN, negative, below half a lira) change nothing: a bug elsewhere must not ruin a save. */
export class Wallet implements Pick<EconomyService, 'money' | 'earn' | 'spend' | 'history'> {
  #money: number;
  #history: MoneyMovement[] = [];
  readonly #changed: (movement: MoneyMovement) => void;
  readonly #complain: (text: string) => void;

  constructor(start: number, changed: (movement: MoneyMovement) => void, complain: (text: string) => void = () => {}) {
    this.#money = clean(start) ?? 0;
    this.#changed = changed;
    this.#complain = complain;
  }

  get money(): number {
    return this.#money;
  }

  /** Newest first. */
  get history(): readonly MoneyMovement[] {
    return this.#history;
  }

  earn(amount: number, reason: string): void {
    const sum = clean(amount);
    if (sum === null) this.#complain(`earn(${amount}, "${reason}") ignored`);
    else this.#move(Math.min(sum, MAX_MONEY - this.#money), reason);
  }

  spend(amount: number, reason: string): boolean {
    const sum = clean(amount);
    if (sum === null) {
      this.#complain(`spend(${amount}, "${reason}") refused`);
      return false;
    }
    if (sum > this.#money) return false;
    this.#move(-sum, reason);
    return true;
  }

  /** Loaded games: no movement, but the display has to know. */
  restore(money: unknown, history: unknown): void {
    const before = this.#money;
    this.#money = clean(money) ?? before;
    this.#history = Array.isArray(history) ? history.filter(isMovement).slice(0, HISTORY) : [];
    this.#changed({ amount: this.#money - before, reason: 'save:load', balance: this.#money, at: Date.now() });
  }

  #move(amount: number, reason: string): void {
    if (amount === 0) return;
    this.#money += amount;
    const movement = { amount, reason, balance: this.#money, at: Date.now() };
    this.#history = [movement, ...this.#history].slice(0, HISTORY);
    this.#changed(movement);
  }
}

function clean(amount: unknown): number | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return null;
  return Math.min(Math.round(amount), MAX_MONEY);
}

function isMovement(m: unknown): m is MoneyMovement {
  const v = m as MoneyMovement | null;
  return typeof v === 'object' && v !== null && Number.isFinite(v.amount) && Number.isFinite(v.balance) && Number.isFinite(v.at) && typeof v.reason === 'string';
}
