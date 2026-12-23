import type { Unsubscribe } from '@contracts';
import { CountUp } from './numbers.ts';
import { el, Fader, icon, type HudPart, type HudWorld } from './part.ts';

/** Upper right corner: wanted stars, money that counts up, weapon and ammunition. */

export class Wanted implements HudPart {
  readonly #world: HudWorld;
  readonly #stars = Array.from({ length: 5 }, () => icon('star'));
  readonly #root = el('div', 'hud-stars', ...this.#stars);
  readonly #fader = new Fader(this.#root);
  #level = 0;

  constructor(world: HudWorld) {
    this.#world = world;
    world.ui.dock('top-right', this.#fader.element, 10);
  }

  update(dt: number): void {
    const level = Math.round(this.#world.wanted?.level ?? 0);
    if (level !== this.#level) {
      // The last star blinks away instead of vanishing.
      this.#fader.show(level ? 0 : 2.5);
      this.#stars.forEach((s, i) => s.classList.toggle('on', i < level));
      this.#root.classList.toggle('lost', level < this.#level);
      this.#root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      this.#root.animate([{ opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }], { duration: 420, iterations: 4 });
      this.#level = level;
    }
    this.#fader.update(dt, level > 0);
  }
}

export class Money implements HudPart {
  readonly #world: HudWorld;
  readonly #amount = el('div', 'ui-number');
  readonly #delta = el('div', 'hud-delta ui-number');
  readonly #fader: Fader;
  readonly #off: Unsubscribe;
  #count: CountUp | null = null;
  #sum = 0;
  #deltaLeft = 0;

  constructor(world: HudWorld) {
    this.#world = world;
    this.#fader = new Fader(el('div', 'hud-money ui-bare', this.#amount, this.#delta));
    world.ui.dock('top-right', this.#fader.element, 20);
    this.#off = world.ctx.events.on('economy:changed', ({ money, delta }) => {
      this.#count ??= new CountUp(money - delta);
      this.#count.to(money);
      this.#sum += delta;
      this.#deltaLeft = 2.6;
      this.#writeDelta();
      this.#fader.show(7);
    });
  }

  #writeDelta(): void {
    this.#delta.textContent = this.#sum ? `${this.#sum > 0 ? '+' : ''}${this.#world.ui.money(this.#sum)}` : '';
    this.#delta.classList.toggle('loss', this.#sum < 0);
  }

  refresh(): void {
    if (this.#count) this.#amount.textContent = this.#world.ui.money(this.#count.shown);
    this.#writeDelta();
  }

  update(dt: number, keep: boolean): void {
    const { economy, ui } = this.#world;
    if (!economy) return;
    if (!this.#count) {
      this.#count = new CountUp(economy.money);
      this.#amount.textContent = ui.money(economy.money);
      this.#fader.show(7);
    }
    if (this.#count.step(dt)) this.#amount.textContent = ui.money(this.#count.shown);
    if (this.#deltaLeft > 0 && (this.#deltaLeft -= dt) <= 0) {
      this.#sum = 0;
      this.#writeDelta();
    }
    this.#fader.update(dt, keep);
  }

  dispose(): void {
    this.#off();
  }
}

export class Weapon implements HudPart {
  readonly #world: HudWorld;
  readonly #name = el('span', 'hud-weapon-name');
  readonly #magazine = el('b', 'ui-number');
  readonly #ammo = el('span', 'ui-number');
  readonly #rounds = el('span', 'hud-rounds', this.#magazine, this.#ammo);
  readonly #fader = new Fader(el('div', 'hud-weapon ui-bare', this.#name, this.#rounds));
  #def: unknown = null;
  #shownMagazine = -1;
  #shownAmmo = -1;

  constructor(world: HudWorld) {
    this.#world = world;
    world.ui.dock('top-right', this.#fader.element, 30);
  }

  update(dt: number, keep: boolean): void {
    const now = this.#world.combat?.current ?? null;
    if (now && now.def !== this.#def) {
      this.#world.ui.write(this.#name, now.def.name);
      this.#rounds.hidden = now.def.kind === 'melee';
      this.#fader.show(4);
    }
    if (!now && this.#def) this.#fader.hide();
    this.#def = now?.def ?? null;
    if (now && now.def.kind !== 'melee' && (now.magazine !== this.#shownMagazine || now.ammo !== this.#shownAmmo)) {
      this.#shownMagazine = now.magazine;
      this.#shownAmmo = now.ammo;
      this.#magazine.textContent = String(now.magazine);
      this.#magazine.classList.toggle('empty', now.magazine === 0);
      this.#ammo.textContent = String(now.ammo);
      this.#fader.show(4);
    }
    this.#fader.update(dt, now !== null && (keep || this.#world.camera?.mode === 'aim'));
  }
}
