import type { CharacterLook, GameContext, LocalText } from '@contracts';
import '@contracts/ext/player.ts';
import { button, el, say, SidePanel } from './dom.ts';
import { BEARDS, BOTTOMS, CLOTH, HAIR, HAIR_COLORS, HATS, SHOES, step, TOPS } from './outfits.ts';

/** Clothes on the left and right arrow, colours underneath; the player wears every choice at once. */
export class WardrobePanel {
  readonly #ctx: GameContext;
  readonly #side: SidePanel;
  readonly #saved: (look: CharacterLook) => void;

  constructor(ctx: GameContext, saved: (look: CharacterLook) => void) {
    this.#ctx = ctx;
    this.#saved = saved;
    this.#side = new SidePanel(ctx, 'wardrobe');
  }

  open(): void {
    const player = this.#ctx.services.tryGet('player'), camera = this.#ctx.services.tryGet('camera');
    if (!player) return;
    const before = player.character.look, unlock = player.lock('wardrobe'), distance = camera?.distance;
    let look: CharacterLook = structuredClone(before);
    if (camera?.lookTo) {
      // From the front, close enough for buttons.
      camera.lookTo(player.yaw + Math.PI * 0.86, -0.05);
      if (distance !== undefined) camera.distance = 2.4;
    }
    const shown = this.#side.open({ tr: 'Gardırop', en: 'Wardrobe' }, () => {
      unlock();
      if (camera && distance !== undefined) camera.distance = distance;
      this.#saved(look);
    });
    if (!shown) return unlock();
    const put = (change: Partial<CharacterLook>): void => {
      look = { ...look, ...change };
      player.character.setLook(look);
      draw();
    };
    const draw = (): void => {
      const rows = [
        ...this.#choice({ tr: 'Üst', en: 'Top' }, TOPS, look.top.style, (style) => put({ top: { ...look.top, style } }), CLOTH, look.top.color, (color) => put({ top: { ...look.top, color } })),
        ...this.#choice({ tr: 'Alt', en: 'Bottom' }, BOTTOMS, look.bottom.style, (style) => put({ bottom: { ...look.bottom, style } }), CLOTH, look.bottom.color, (color) => put({ bottom: { ...look.bottom, color } })),
        ...this.#choice({ tr: 'Şapka', en: 'Hat' }, HATS, look.hat?.style ?? 'none', (style) => put({ hat: { style, color: look.hat?.color ?? CLOTH[1]! } }), look.hat && look.hat.style !== 'none' ? CLOTH : [], look.hat?.color ?? '', (color) => put({ hat: { style: look.hat?.style ?? 'cap', color } })),
        ...this.#colours({ tr: 'Ayakkabı', en: 'Shoes' }, SHOES, look.shoes.color, (color) => put({ shoes: { color } })),
        ...this.#choice({ tr: 'Saç', en: 'Hair' }, HAIR, look.hair.style, (style) => put({ hair: { ...look.hair, style } }), HAIR_COLORS, look.hair.color, (color) => put({ hair: { ...look.hair, color } })),
        ...(look.sex === 'male' ? this.#choice({ tr: 'Sakal', en: 'Beard' }, BEARDS, look.beard ?? 'none', (beard) => put({ beard }), [], '', () => {}) : []),
      ];
      const ui = this.#side.ui!;
      const undo = button(ui, '', { tr: 'Vazgeç', en: 'Undo' }, () => put(structuredClone(before)));
      const done = button(ui, 'home-main', { tr: 'Böyle çıkıyorum', en: 'I am going out like this' }, () => this.#side.close());
      undo.dataset.key = 'undo';
      done.dataset.key = 'done';
      this.#side.show(el('div', 'home-row', ...rows), el('div', 'home-actions', done, undo));
    };
    draw();
  }

  dispose(): void {
    this.#side.close();
  }

  #choice<T extends string>(label: LocalText, list: ReadonlyArray<readonly [T, LocalText]>, now: T, set: (id: T) => void, colours: readonly string[], colour: string, paint: (c: string) => void): HTMLElement[] {
    const ui = this.#side.ui!, name = list.find(([id]) => id === now)?.[1] ?? { tr: '–', en: '–' };
    const arrow = (by: 1 | -1): HTMLButtonElement => {
      const b = el('button', '', by > 0 ? '›' : '‹');
      b.dataset.key = `${label.en}${by}`;
      b.setAttribute('aria-label', ui.t(by > 0 ? { tr: 'Sonraki', en: 'Next' } : { tr: 'Önceki', en: 'Previous' }));
      b.addEventListener('click', () => set(step(list, now, by)));
      return b;
    };
    return [say(ui, 'span', '', label), el('div', 'home-step', arrow(-1), say(ui, 'b', '', name), arrow(1)), ...(colours.length ? [this.#swatches(label.en, colours, colour, paint)] : [])];
  }

  #colours(label: LocalText, colours: readonly string[], now: string, paint: (c: string) => void): HTMLElement[] {
    return [say(this.#side.ui!, 'span', '', label), this.#swatches(label.en, colours, now, paint)];
  }

  #swatches(key: string, colours: readonly string[], now: string, paint: (c: string) => void): HTMLElement {
    return el('div', 'home-swatches', ...colours.map((c) => {
      const b = el('button', 'home-swatch');
      b.style.setProperty('--swatch', c);
      b.dataset.key = `${key}${c}`;
      b.setAttribute('aria-pressed', String(c === now));
      b.setAttribute('aria-label', c);
      b.addEventListener('click', () => paint(c));
      return b;
    }));
  }
}
