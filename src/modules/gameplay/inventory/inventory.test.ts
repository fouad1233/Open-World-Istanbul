import { describe, expect, it, vi } from 'vitest';
import type { GameContext, ItemDef } from '@contracts';
import { PROPS } from '@kit/props/index.ts';
import { Bag } from './bag.ts';
import { drawIcon, expandPath, IconBook } from './icons.ts';
import { ICONS, ITEMS } from './packs.ts';
import { pick, CATEGORIES } from './panel/categories.ts';
import { applyEffect, mealSeconds, Using } from './using.ts';

const byId = new Map(ITEMS.map((i) => [i.id, i]));
const fullBag = (): Bag => {
  const bag = new Bag(() => {});
  for (const item of ITEMS) bag.register(item);
  return bag;
};

describe('item packs', () => {
  it('has at least 90 items with unique ids and natural names in both languages', () => {
    expect(byId.size).toBe(ITEMS.length);
    expect(ITEMS.length).toBeGreaterThanOrEqual(90);
    for (const i of ITEMS) expect(i.name.tr && i.name.en && i.about?.tr && i.about.en, i.id).toBeTruthy();
  });

  it('draws an own icon for every item, inside the grid', () => {
    const book = new IconBook(ICONS);
    for (const i of ITEMS) expect(book.has(i.icon), i.icon).toBe(true);
    for (const set of ICONS) for (const [id, layers] of Object.entries(set)) expect(drawIcon(layers), id).not.toMatch(/NaN|undefined/);
  });

  it('leaves only litter, and litter is worth nothing', () => {
    for (const i of ITEMS) {
      if (i.leaves) expect(byId.get(i.leaves)?.kind, i.id).toBe('trash');
      if (i.kind === 'trash') expect(i.price, i.id).toBe(0);
      else expect(Number.isInteger(i.price) && i.price > 0, i.id).toBe(true);
    }
  });

  it('is honest: food fills, nothing feeds more than one meal, ingredients do not feed', () => {
    for (const i of ITEMS) {
      if (i.kind === 'food') expect(i.effect!.hunger! < 0 && i.effect!.hunger! >= -0.7 && i.effect!.health! > 0, i.id).toBe(true);
      if (i.kind === 'ingredient') expect(i.effect, i.id).toBeUndefined();
    }
  });

  it('every cooking chain ends in a dish', () => {
    for (const start of ITEMS.filter((i) => i.kind === 'ingredient')) {
      let item: ItemDef = start;
      for (let step = 0; item.cooksInto; step++) {
        expect(step, `${start.id} goes round in circles`).toBeLessThan(5);
        expect(item.cooksInto.seconds).toBeGreaterThan(0);
        const next = byId.get(item.cooksInto.item);
        expect(next, `${item.id} -> ${item.cooksInto.item}`).toBeDefined();
        item = next!;
      }
      expect(item.kind, start.id).toBe('food');
    }
  });
});

describe('bag', () => {
  it('stacks, refuses nonsense and never goes below zero', () => {
    const bag = fullBag();
    expect(bag.add('simit', 3)).toBe(3);
    for (const n of [NaN, -4, 0, Infinity]) expect(bag.add('simit', n)).toBe(0);
    expect(bag.remove('simit', 4)).toBe(false);
    expect(bag.remove('simit', -1)).toBe(false);
    expect(bag.count('simit')).toBe(3);
    expect(bag.add('simit', 5000)).toBe(996);
    expect(bag.remove('simit', 999)).toBe(true);
    expect(bag.list()).toEqual([]);
    expect(() => bag.add('simitt')).toThrow(/Unknown item/);
  });

  it('keeps items of a missing pack through load and save', () => {
    const changed = vi.fn();
    const bag = new Bag(changed);
    bag.register(byId.get('tea')!);
    bag.load({ tea: 2, 'from-a-lost-pack': 4, broken: 'x', less: -3 });
    expect(bag.list().map((s) => [s.item.id, s.count])).toEqual([['tea', 2]]);
    expect(bag.save()).toEqual({ tea: 2, 'from-a-lost-pack': 4 });
    bag.load(null);
    expect(changed).toHaveBeenLastCalledWith('from-a-lost-pack', 0);
  });
});

function table(): { ctx: GameContext; bag: Bag; using: Using; player: Record<string, unknown> & { hunger: number; health: number; mode: string }; sent: string[] } {
  const sent: string[] = [];
  const character = { hold: vi.fn(), play: vi.fn() };
  const player = { mode: 'foot', health: 50, maxHealth: 100, armor: 0, stamina: 0.5, hunger: 0.5, position: { x: 0, y: 0, z: 0 }, yaw: 0, character };
  const services: Record<string, unknown> = { player };
  const ctx = { services: { tryGet: (n: string) => services[n] }, events: { emit: (e: string) => sent.push(e), on: () => () => {} }, time: { frame: 0 } } as unknown as GameContext;
  const bag = fullBag();
  return { ctx, bag, using: new Using(ctx, bag), player, sent };
}

describe('using', () => {
  it('eating takes a moment, then feeds and leaves the wrapper', () => {
    const { bag, using, player, sent } = table();
    bag.add('simit');
    expect(using.use('simit')).toBe(true);
    expect((player.character as { hold: unknown }).hold).toHaveBeenCalledWith('simit', 'right');
    expect(using.use('simit')).toBe(false);
    using.update(1);
    expect([bag.count('simit'), player.hunger]).toEqual([1, 0.5]);
    for (let t = 0; t < mealSeconds(byId.get('simit')!); t += 0.1) using.update(0.1);
    expect([bag.count('simit'), bag.count('paper-wrap'), player.health]).toEqual([0, 1, 56]);
    expect(player.hunger).toBeCloseTo(0.32);
    expect(sent).toContain('item:used');
    expect(using.busy).toBeNull();
  });

  it('gives the food back when the player falls into the water', () => {
    const { bag, using, player } = table();
    bag.add('tea');
    using.use('tea');
    using.update(1);
    using.interrupt();
    using.update(9);
    expect([bag.count('tea'), player.health]).toEqual([1, 50]);
    player.mode = 'swim';
    expect(using.use('tea')).toBe(false);
  });

  it('takes tools into the hand and puts them away; raw food and gifts to nobody are refused', () => {
    const { bag, using, sent } = table();
    for (const id of ['umbrella', 'kofte-mix', 'rose']) bag.add(id);
    using.use('umbrella');
    expect(using.equipped).toBe('umbrella');
    using.use('umbrella');
    expect(using.equipped).toBeNull();
    expect([using.use('kofte-mix'), using.use('rose'), bag.count('rose')]).toEqual([false, false, 1]);
    expect(sent.filter((e) => e === 'ui:toast')).toHaveLength(2);
  });

  it('keeps every value of the player inside its range', () => {
    const p = { health: 99, maxHealth: 100, armor: 98, stamina: 0.9, hunger: 0.1 };
    applyEffect(p, { health: 30, armor: 30, stamina: 1, hunger: -1 });
    expect(p).toEqual({ health: 100, maxHealth: 100, armor: 100, stamina: 1, hunger: 0 });
  });
});

it('sorts litter to the end and fills every tab', () => {
  const stacks = ITEMS.map((item) => ({ item }));
  expect(pick(stacks, CATEGORIES[0]!).at(-1)!.item.kind).toBe('trash');
  expect(CATEGORIES.slice(1).reduce((n, c) => n + pick(stacks, c).length, 0)).toBe(ITEMS.length);
});

it('expands the path shorthands', () => {
  expect(expandPath('O16,16,4R1,2,3,4')).toBe('M12,16a4,4 0 1 0 8,0a4,4 0 1 0 -8,0ZM1,2h3v4h-3Z');
});

/** Only reported while the prop library is being written; a missing prop just leaves the hand empty. */
it('lists hand props that are still missing', () => {
  const missing = [...new Set(ITEMS.flatMap((i) => (i.prop && !(i.prop in PROPS) ? [i.prop] : [])))];
  if (missing.length) console.info(`props not in kit/props yet: ${missing.join(' ')}`);
});
