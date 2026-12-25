import type { CheatDef, CheatService, GameContext, LocalText, Unsubscribe } from '@contracts';
import type { CheatExcuse, CheatPowers, FallingThing, VehicleWish } from '@contracts/ext/cheats.ts';
import { Matcher, plain } from './matcher.ts';
import { missingText } from './words.ts';

export const noPowers = (): CheatPowers => ({
  immortal: false, fed: false, tireless: false, runBoost: 0, jumpSpeed: 0, jetpack: false, carsFly: false, carsFloat: false, carsGrip: false,
  carsHidden: false, carsNitro: false, carsExplosive: false, carsWeightless: false, trafficPaint: null,
});

/** The parts of the module a cheat can reach through the service. */
export interface Helpers {
  bring(wish: VehicleWish): Promise<void>;
  rain(thing: FallingThing | null): void;
  disco(on: boolean): void;
}

const isExcuse = (e: unknown): e is CheatExcuse => typeof e === 'object' && e !== null && 'excuse' in e;

/** Knows all codes, runs them and remembers which switches are on. */
export class Cheats implements CheatService {
  readonly matcher = new Matcher();
  readonly powers = noPowers();
  readonly active = new Set<string>();
  usedCount = 0;
  readonly #ctx: GameContext;
  readonly #helpers: Helpers;
  readonly #defs = new Map<string, CheatDef>();
  readonly #timers = new Set<{ every: number; left: number; run: () => void }>();
  #list: readonly CheatDef[] | null = null;

  constructor(ctx: GameContext, helpers: Helpers) {
    this.#ctx = ctx;
    this.#helpers = helpers;
  }

  get all(): readonly CheatDef[] {
    return (this.#list ??= [...this.#defs.values()]);
  }

  register(cheat: CheatDef): Unsubscribe {
    const typed = [cheat.code, ...(cheat.aliases ?? [])];
    for (const t of typed) {
      const taken = this.matcher.resolve(t);
      if (taken) this.#ctx.log('cheats').warn(`${cheat.code}: "${t}" belongs to ${taken}`);
    }
    this.#defs.set(cheat.code, cheat);
    for (const t of typed) this.matcher.add(t, cheat.code);
    this.#list = null;
    return () => {
      if (this.active.has(cheat.code)) this.run(cheat.code);
      this.#defs.delete(cheat.code);
      for (const t of typed) this.matcher.remove(t);
      this.#list = null;
    };
  }

  run(code: string): boolean {
    const cheat = this.#defs.get(this.matcher.resolve(plain(code)) ?? '');
    if (!cheat) return false;
    const on = !cheat.toggle || !this.active.has(cheat.code), { services } = this.#ctx;
    const missing = on ? cheat.needs?.find((s) => !services.has(s)) : undefined;
    if (missing) {
      this.#sorry(missingText(missing));
      return true;
    }
    if (on && cheat.group) for (const c of this.all) if (c.group === cheat.group && c !== cheat && this.active.has(c.code)) this.#switchOff(c);
    try {
      const wait = cheat.run(this.#ctx, on);
      if (wait instanceof Promise) void wait.then(() => this.#done(cheat, on), (e: unknown) => this.#failed(cheat, e));
      else this.#done(cheat, on);
    } catch (e) {
      this.#failed(cheat, e);
    }
    return true;
  }

  stopAll(): void {
    for (const code of [...this.active]) this.#switchOff(this.#defs.get(code)!);
  }

  every(seconds: number, run: () => void): Unsubscribe {
    const timer = { every: seconds, left: 0, run };
    this.#timers.add(timer);
    return () => void this.#timers.delete(timer);
  }

  update(dt: number): void {
    for (const t of this.#timers) {
      if ((t.left -= dt) > 0) continue;
      t.left = t.every;
      t.run();
    }
  }

  bring(wish: VehicleWish): Promise<void> {
    return this.#helpers.bring(wish);
  }

  rain(thing: FallingThing | null): void {
    this.#helpers.rain(thing);
  }

  disco(on: boolean): void {
    this.#helpers.disco(on);
  }

  #switchOff(cheat: CheatDef): void {
    this.active.delete(cheat.code);
    try {
      void cheat.run(this.#ctx, false);
    } catch (e) {
      this.#ctx.log('cheats').warn(`${cheat.code} could not be switched off`, e);
    }
  }

  #done(cheat: CheatDef, on: boolean): void {
    if (cheat.toggle) on ? this.active.add(cheat.code) : this.active.delete(cheat.code);
    this.usedCount++;
    this.#ctx.events.emit('cheat:used', { code: cheat.code, active: on });
  }

  #failed(cheat: CheatDef, e: unknown): void {
    if (isExcuse(e)) return this.#sorry(e.excuse);
    this.#ctx.log('cheats').error(`${cheat.code} failed`, e);
    this.#sorry({ tr: 'Hile tutmadı, bir terslik oldu.', en: 'The cheat did not work, something went wrong.' });
  }

  #sorry(text: LocalText): void {
    this.#ctx.services.tryGet('audio')?.play('ui.error', { bus: 'ui' });
    this.#ctx.events.emit('ui:toast', { text, icon: 'cheat' });
  }
}
