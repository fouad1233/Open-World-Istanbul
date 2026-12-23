import { describe, expect, it } from 'vitest';
import type { ItemDef } from '@contracts';
import { dishesOf, takeOne } from './dishes.ts';
import { coldHob, heat, heatWhileAway, quality, secondsLeft, stage, type Hob } from './heat.ts';
import { addRubbish, catchUp, forgetUnknown, newHome, readHome } from './home-state.ts';
import { drawTea, emptyTeapot, fillTeapot, GLASSES, pourGlass, teaStage } from './tea.ts';

const item = (id: string, kind: ItemDef['kind'], cooksInto?: ItemDef['cooksInto']): [string, ItemDef] => [id, { id, kind, icon: id, price: 1, name: { tr: id, en: id }, cooksInto }];
/** The shapes the item packs use: oven, stove, a chain of two steps, and something nobody has drawn. */
const DISHES = dishesOf(new Map([
  item('borek-tray', 'ingredient', { item: 'borek', seconds: 24, on: 'oven' }), item('borek', 'food'), item('chicken-raw', 'ingredient', { item: 'roast-chicken', seconds: 28, on: 'oven' }), item('roast-chicken', 'food'),
  item('aubergines', 'ingredient', { item: 'karniyarik-raw', seconds: 12, on: 'stove' }), item('karniyarik-raw', 'ingredient', { item: 'karniyarik', seconds: 18, on: 'oven' }), item('karniyarik', 'food'),
  item('toast-raw', 'ingredient', { item: 'toast', seconds: 8, on: 'stove' }), item('toast', 'food'), item('odd', 'ingredient', { item: 'odder', seconds: 20, on: 'oven' }), item('odder', 'food'), item('lost', 'ingredient', { item: 'nothing', seconds: 5, on: 'oven' }),
]));
const dishOf = (id: string) => DISHES.get(id)!;

const cook = (id: string, set: number, seconds: number): Hob => {
  const hob = { ...coldHob(), dish: id, on: true, set };
  heat(hob, dishOf(id), seconds);
  return hob;
};

describe('oven', () => {
  it.each([...DISHES])('%s is good at its ideal temperature after the promised time', (id, dish) => {
    const time = secondsLeft({ ...coldHob(), dish: id, on: true, set: dish.ideal }, dish);
    expect(time).toBeLessThan(75);
    const hob = cook(id, dish.ideal, time + 1);
    expect(stage(hob)).toBe('ready');
    expect(quality(hob)).toBeGreaterThan(0.85);
  });

  it('goes through all stages and burns when forgotten', () => {
    const hob = { ...coldHob(), dish: 'borek-tray', on: true, set: 190 }, seen = [stage(hob)];
    for (let t = 0; t < 120; t++) {
      heat(hob, dishOf('borek-tray'), 1);
      if (stage(hob) !== seen.at(-1)) seen.push(stage(hob));
    }
    expect(seen).toEqual(['raw', 'cooking', 'ready', 'over', 'burnt']);
    expect(quality(hob)).toBe(0);
  });

  it('gives time to answer the bell', () => {
    const dish = dishOf('toast-raw'), hob = cook(dish.id, dish.ideal, 0);
    const ready = secondsLeft(hob, dish);
    heat(hob, dish, ready + 5);
    expect(stage(hob)).toBe('ready');
  });

  it('too hot: burnt outside, raw inside', () => {
    const hob = cook('karniyarik-raw', 280, 21);
    expect(hob.done).toBeLessThan(1.35);
    expect(stage(hob)).toBe('burnt');
  });

  it('too cool: takes much longer and stays pale', () => {
    const dish = dishOf('chicken-raw');
    const slow = secondsLeft({ ...coldHob(), dish: dish.id, on: true, set: 150 }, dish), right = secondsLeft({ ...coldHob(), dish: dish.id, on: true, set: 210 }, dish);
    expect(slow).toBeGreaterThan(right * 1.6);
    const pale = cook(dish.id, 150, slow);
    expect(quality(pale)).toBeLessThan(0.85);
  });

  it('rings once, and an open door cools it', () => {
    const hob = { ...coldHob(), on: true, set: 200, timer: 5 };
    expect(heat(hob, null, 4)).toBe(false);
    expect(heat(hob, null, 2)).toBe(true);
    expect(heat(hob, null, 2)).toBe(false);
    heat(hob, null, 40);
    const hot = hob.temp;
    heat(hob, null, 10, true);
    expect(hob.temp).toBeLessThan(hot - 30);
  });

  it('does not depend on the frame rate', () => {
    const a = cook('borek-tray', 190, 18), b = { ...coldHob(), dish: 'borek-tray', on: true, set: 190 };
    for (let i = 0; i < 18 * 60; i++) heat(b, dishOf('borek-tray'), 1 / 60);
    expect(b.done).toBeCloseTo(a.done, 1);
  });

  it('is burnt and off after a long absence', () => {
    const hob = cook('borek-tray', 190, 5);
    heatWhileAway(hob, dishOf('borek-tray'), 5000);
    expect(stage(hob)).toBe('burnt');
    expect(hob.on).toBe(false);
  });
});

describe('ingredients', () => {
  it('knows the pans of the item packs, half-way steps and dishes nobody has drawn', () => {
    expect([...DISHES.keys()]).toEqual(['borek-tray', 'chicken-raw', 'aubergines', 'karniyarik-raw', 'toast-raw', 'odd']);
    expect(dishOf('aubergines')).toMatchObject({ makes: 'karniyarik-raw', servings: 0 });
    expect(dishOf('odd')).toMatchObject({ look: 'cake', servings: 2 });
  });

  it('takes from the fridge first, then from the bag', () => {
    const fridge = { rice: 1 }, items: Record<string, number> = { rice: 1 }, bag = { count: (id: string) => items[id] ?? 0, remove: (id: string, n = 1) => (items[id]! -= n) };
    expect(takeOne('rice', fridge, bag)).toBe(true);
    expect([fridge, items]).toEqual([{}, { rice: 1 }]);
    expect(takeOne('rice', fridge, bag)).toBe(true);
    expect(takeOne('rice', fridge, bag)).toBe(false);
    expect(items).toEqual({ rice: 0 });
  });
});

describe('tea', () => {
  it('boils, draws, is poured and runs out', () => {
    const t = emptyTeapot();
    expect(pourGlass(t)).toBe(false);
    fillTeapot(t);
    const events: string[] = [];
    for (let s = 0; s < 60 && teaStage(t) !== 'ready'; s++) events.push(drawTea(t, 1) ?? '');
    expect(events.filter(Boolean)).toEqual(['boils', 'ready']);
    t.on = false;
    let glasses = 0;
    while (pourGlass(t)) glasses++;
    expect(glasses).toBeGreaterThanOrEqual(GLASSES - 1);
    expect(teaStage(t)).toBe('empty');
  });

  it('boils dry on the flame', () => {
    const t = emptyTeapot();
    fillTeapot(t);
    let last: string | null = null;
    for (let s = 0; s < 900; s++) last = drawTea(t, 1) ?? last;
    expect(last).toBe('dry');
    expect(t.on).toBe(false);
  });
});

describe('state of a home', () => {
  it('survives saving and continues where the time went', () => {
    const home = newHome({ egg: 6 });
    Object.assign(home.oven, { dish: 'borek-tray', on: true, set: 190 });
    home.leftAt = 100;
    const loaded = readHome(JSON.parse(JSON.stringify(home)) as Record<string, unknown>);
    expect(loaded).toEqual(home);
    catchUp(loaded, DISHES, 117);
    expect(stage(loaded.oven)).toBe('cooking');
    expect(loaded.leftAt).toBe(-1);
    loaded.leftAt = 117;
    catchUp(loaded, DISHES, 4000);
    expect(stage(loaded.oven)).toBe('burnt');
  });

  it('starts fresh from an empty or broken save', () => {
    expect(readHome({}, { milk: 1 }).fridge).toEqual({ milk: 1 });
    const odd = readHome({ version: 1, fridge: { egg: 2 }, oven: { dish: 'no-such-dish', temp: 50 }, tea: 7 });
    forgetUnknown(odd, DISHES);
    expect(odd.fridge).toEqual({ egg: 2 });
    expect(odd.oven).toMatchObject({ dish: null, temp: 50, set: 180 });
    expect(odd.tea).toEqual(emptyTeapot());
    expect(odd.lamps).toEqual({});
  });

  it('keeps the same object, because the room holds it', () => {
    const state: Record<string, unknown> = {};
    expect(readHome(state)).toBe(state);
  });

  it('tells once that the bag is full', () => {
    const home = newHome();
    expect([addRubbish(home, 0.5), addRubbish(home, 0.4), addRubbish(home, 0.4)]).toEqual([false, true, false]);
  });
});
