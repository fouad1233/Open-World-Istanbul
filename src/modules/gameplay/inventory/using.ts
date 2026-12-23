import type { GameContext, ItemDef, LocalText, PlayerService } from '@contracts';
import type { Bag } from './bag.ts';
import { giveGift } from './gift.ts';

interface Meal { item: ItemDef; at: number; seconds: number; bites: number }

const REFUSALS: Readonly<Record<'no-hands' | 'cook' | 'nobody', LocalText>> = {
  'no-hands': { tr: 'Şimdi olmaz, ellerin dolu.', en: 'Not now, your hands are busy.' },
  cook: { tr: 'Çiğ yenmez. Ocağı ya da fırını olan bir yer bul.', en: 'Not raw. Find a stove or an oven.' },
  nobody: { tr: 'Yakında verecek kimse yok.', en: 'Nobody near you to give it to.' },
};
const HANDS_FREE: ReadonlySet<PlayerService['mode']> = new Set(['foot', 'vehicle', 'activity']);

/** Big meals take longer: a tea 2.3 s, a simit 2.9 s, a kumpir 4.6 s. */
export function mealSeconds(item: ItemDef): number {
  return 2.2 + Math.min(Math.abs(item.effect?.hunger ?? 0), 0.8) * 4;
}

/** Eating, drinking, taking a tool into the hand, giving a present. The item leaves the bag at the last bite, so a save in between is right. */
export class Using {
  equipped: string | null = null;
  #meal: Meal | null = null;
  readonly #ctx: GameContext;
  readonly #bag: Bag;

  constructor(ctx: GameContext, bag: Bag) {
    this.#ctx = ctx;
    this.#bag = bag;
  }

  get busy(): { item: string; progress: number } | null {
    const m = this.#meal;
    return m && { item: m.item.id, progress: Math.min(m.at / m.seconds, 1) };
  }

  use(id: string): boolean {
    const item = this.#bag.items.get(id);
    if (!item || !this.#bag.count(id) || this.#meal) return false;
    const player = this.#ctx.services.tryGet('player');
    if (player && !HANDS_FREE.has(player.mode)) return this.#refuse('no-hands');
    switch (item.kind) {
      case 'food':
      case 'drink':
        this.#begin(item);
        return true;
      case 'tool':
        if (!item.prop) return false;
        this.equip(this.equipped === id ? null : id);
        this.#ctx.events.emit('item:used', { item: id });
        return true;
      case 'gift':
        if (!giveGift(this.#ctx, item)) return this.#refuse('nobody');
        this.#bag.remove(id);
        this.#ctx.events.emit('item:used', { item: id });
        return true;
      case 'ingredient':
        return this.#refuse('cook');
      default:
        return false;
    }
  }

  equip(id: string | null): void {
    if (id === this.equipped) return;
    this.equipped = id;
    if (!this.#meal) this.#holdTool();
    this.#ctx.events.emit('inventory:equipped', { item: id });
  }

  /** Falls into the water, dies: the food stays in the bag. */
  interrupt(): void {
    this.#meal = null;
    this.equip(null);
    this.#holdTool();
  }

  update(dt: number): void {
    const m = this.#meal;
    if (!m) return;
    if (!this.#bag.count(m.item.id)) {
      this.#meal = null;
      this.#holdTool();
      return;
    }
    m.at += dt;
    // One sound per bite, the first when the hand has reached the mouth.
    if (m.at > 0.7 + m.bites * 1.5 && m.at < m.seconds - 0.3) {
      m.bites++;
      this.#ctx.services.tryGet('audio')?.play(m.item.kind === 'drink' ? 'home.drink' : 'home.eat', { position: this.#ctx.services.tryGet('player')?.position });
    }
    if (m.at >= m.seconds) this.#finish(m.item);
  }

  #begin(item: ItemDef): void {
    const seconds = mealSeconds(item);
    this.#meal = { item, at: 0, seconds, bites: 0 };
    const character = this.#ctx.services.tryGet('player')?.character;
    character?.hold(item.prop ?? null, 'right');
    character?.play(item.kind === 'drink' ? 'drink' : 'stand-eat', { upperBody: true, once: true });
  }

  #finish(item: ItemDef): void {
    this.#meal = null;
    this.#holdTool();
    this.#bag.remove(item.id);
    const player = this.#ctx.services.tryGet('player');
    if (player && item.effect) applyEffect(player, item.effect);
    if (item.leaves && this.#bag.items.has(item.leaves)) this.#bag.add(item.leaves);
    this.#ctx.events.emit('item:used', { item: item.id });
  }

  #holdTool(): void {
    const prop = this.equipped ? this.#bag.items.get(this.equipped)?.prop : null;
    this.#ctx.services.tryGet('player')?.character.hold(prop ?? null, 'right');
  }

  #refuse(why: keyof typeof REFUSALS): false {
    this.#ctx.events.emit('ui:toast', { text: REFUSALS[why], icon: 'info', seconds: 3 });
    this.#ctx.services.tryGet('audio')?.play('ui.error');
    return false;
  }
}

/** Effects are added; every value stays inside its range. */
export function applyEffect(player: Pick<PlayerService, 'health' | 'maxHealth' | 'armor' | 'stamina' | 'hunger'>, effect: NonNullable<ItemDef['effect']>): void {
  const clamp = (v: number, max: number): number => Math.min(Math.max(v, 0), max);
  if (effect.health) player.health = clamp(player.health + effect.health, Math.max(player.maxHealth, player.health));
  if (effect.armor) player.armor = clamp(player.armor + effect.armor, 100);
  if (effect.stamina) player.stamina = clamp(player.stamina + effect.stamina, 1);
  if (effect.hunger) player.hunger = clamp(player.hunger + effect.hunger, 1);
}
