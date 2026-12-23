import type { ItemDef, LocalText, PlayerService, UiService } from '@contracts';
import { el, say } from './dom.ts';

interface Meter { bar: HTMLElement; word: HTMLElement; read(p: PlayerService): number; gain(e: NonNullable<ItemDef['effect']>, p: PlayerService): number }

const LIST: ReadonlyArray<{ id: string; name: LocalText } & Pick<Meter, 'read' | 'gain'>> = [
  { id: 'health', name: { tr: 'Can', en: 'Health' }, read: (p) => p.health / p.maxHealth, gain: (e, p) => (e.health ?? 0) / p.maxHealth },
  { id: 'food', name: { tr: 'Tokluk', en: 'Fullness' }, read: (p) => 1 - p.hunger, gain: (e) => -(e.hunger ?? 0) },
  { id: 'stamina', name: { tr: 'Enerji', en: 'Energy' }, read: (p) => p.stamina, gain: (e) => e.stamina ?? 0 },
];

/** Three bars; the light part shows what the chosen item would add. */
export class Meters {
  readonly root = el('div', 'bag-meters');
  readonly #meters: Meter[];

  constructor(ui: UiService) {
    this.#meters = LIST.map((m) => {
      const bar = el('i', 'bag-meter-bar'), word = el('b', 'ui-number');
      bar.dataset.meter = m.id;
      this.root.append(el('div', 'bag-meter', say(ui, 'span', 'ui-caps', m.name), word, bar));
      return { ...m, bar, word };
    });
  }

  show(player: PlayerService | undefined, item: ItemDef | null): void {
    this.root.hidden = !player;
    if (!player) return;
    for (const { bar, word, read, gain } of this.#meters) {
      const now = Math.min(Math.max(read(player), 0), 1), then = Math.min(Math.max(now + (item?.effect ? gain(item.effect, player) : 0), 0), 1);
      const text = `${Math.round(now * 100)}`;
      if (word.textContent !== text) word.textContent = text;
      bar.style.setProperty('--now', now.toFixed(3));
      bar.style.setProperty('--then', then.toFixed(3));
    }
  }
}
