import type { EntityRef, Interactable } from '@contracts';
import type { DialogOptions } from '@contracts/ext/dialog.ts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import { describe, expect, it } from 'vitest';
import { choose, type Viewer } from './choose.ts';
import { DialogQueue } from './dialog-queue.ts';
import { Interactables } from './interactables.ts';
import { PointGrid } from './point-grid.ts';
import { SpotRegistry } from './spot-registry.ts';
import { UsePress } from './use-press.ts';

const viewer = (over: Partial<Viewer> = {}): Viewer => ({ x: 0, y: 0, z: 0, bodyYaw: 0, viewYaw: 0, mode: 'foot', ...over });
const thing = (id: string, x: number, z: number, over: Partial<Interactable> = {}): Interactable => ({
  id, position: { x, y: 0.5, z }, radius: 2, prompt: { tr: id, en: id }, use() {}, ...over,
});
const best = (items: Interactable[], v = viewer(), current: Interactable | null = null): string | undefined => choose(items, items.length, v, current)?.id;

describe('choice', () => {
  it('prefers what is near and what the camera looks at', () => {
    expect(best([thing('far', 0, -1.8), thing('near', 0, -0.8)])).toBe('near');
    expect(best([thing('left', -1, 0), thing('ahead', 0, -1)])).toBe('ahead');
    expect(best([thing('left', -1, 0), thing('ahead', 0, -1)], viewer({ viewYaw: Math.PI / 2 }))).toBe('left');
  });

  it('puts priority over distance, but not over reach', () => {
    expect(best([thing('near', 0, -0.5), thing('important', 0, -1.9, { priority: 5 })])).toBe('important');
    expect(best([thing('near', 0, -0.5), thing('important', 0, -2.1, { priority: 5 })])).toBe('near');
  });

  it('keeps the choice when two are about equally good', () => {
    const a = thing('a', -0.7, -1), b = thing('b', 0.7, -1);
    let current: Interactable | null = null, changes = 0;
    for (let i = 0; i < 200; i++) {
      // A hand on the mouse: the view trembles around the middle.
      const next: Interactable | null = choose([a, b], 2, viewer({ viewYaw: Math.sin(i * 1.7) * 0.08 }), current);
      if (next !== current) changes++;
      current = next;
    }
    expect(changes).toBe(1);
    expect(best([a, b], viewer({ viewYaw: -0.9 }), a)).toBe('b');
  });

  it('respects facing, mode, floor and the switch', () => {
    const behind = thing('x', 0, 1, { facing: true });
    expect(best([behind])).toBeUndefined();
    expect(best([behind], viewer({ bodyYaw: Math.PI }))).toBe('x');
    expect(best([thing('x', 0, 1)])).toBe('x');
    expect(best([thing('x', 0, -1)], viewer({ mode: 'vehicle' }))).toBeUndefined();
    expect(best([thing('x', 0, -1, { modes: ['activity'] })], viewer({ mode: 'activity' }))).toBe('x');
    expect(best([thing('x', 0, -1, { position: { x: 0, y: 3.4, z: -1 } })])).toBeUndefined();
    expect(best([thing('x', 0, -1, { enabled: () => false })])).toBeUndefined();
  });
});

describe('index', () => {
  it('finds, moves and removes', () => {
    const grid = new PointGrid<string>(), out: string[] = [];
    grid.set('a', -3, 5);
    grid.set('b', 100, 100);
    grid.collect(-3, 5, 1, out);
    expect(out).toEqual(['a']);
    grid.set('a', 101, 100);
    out.length = 0;
    grid.collect(100, 100, 2, out);
    expect(out.sort()).toEqual(['a', 'b']);
    grid.delete('a');
    out.length = 0;
    grid.collect(100, 100, 2, out);
    expect(out).toEqual(['b']);
  });

  it('follows things that move by themselves', () => {
    const items = new Interactables(), boat = thing('boat', 200, 0);
    for (let i = 0; i < 300; i++) items.add(thing(`t${i}`, 50 + i, 50));
    const remove = items.add(boat);
    boat.position.x = 1;
    for (let i = 0; i < 5; i++) items.refresh();
    expect(items.best(viewer(), null)?.id).toBe('boat');
    boat.position.x = 300;
    items.refresh();
    expect(items.best(viewer(), null)).toBeNull();
    remove();
    remove();
    expect(items.size).toBe(300);
  });

  it('answers among 5000 things in under 0.05 ms', () => {
    const items = new Interactables();
    // A crowded square kilometre with a busy corner around the player.
    for (let i = 0; i < 5000; i++) {
      const wide = i % 10 ? 500 : 12, a = i * 2.399963, r = wide * Math.sqrt((i % 997) / 997);
      items.add(thing(`t${i}`, Math.cos(a) * r, Math.sin(a) * r));
    }
    let current: Interactable | null = null;
    const v = viewer(), run = (n: number): number => {
      const t = performance.now();
      for (let i = 0; i < n; i++) {
        v.x = Math.sin(i * 0.01) * 6;
        v.viewYaw = i * 0.02;
        items.refresh();
        current = items.best(v, current);
      }
      return (performance.now() - t) / n;
    };
    run(3000);
    // The machine is shared: the best of a few runs is what the code costs.
    const ms = Math.min(...Array.from({ length: 8 }, () => run(400)));
    console.log(`search among 5000: ${ms.toFixed(4)} ms per frame`);
    expect(ms).toBeLessThan(0.05);
  });
});

describe('press', () => {
  it('uses at once on a tap, once per press', () => {
    const press = new UsePress(), a = {};
    expect(press.update(0.016, a, 0, true, true)).toBe(true);
    expect(press.update(0.016, a, 0, true, false)).toBe(false);
  });

  it('fills while held and falls back when let go', () => {
    const press = new UsePress(), a = {};
    expect(press.update(0.1, a, 0.5, true, true)).toBe(false);
    press.update(0.2, a, 0.5, true, false);
    expect(press.progress).toBeCloseTo(0.6);
    press.update(0.05, a, 0.5, false, false);
    expect(press.progress).toBeLessThan(0.6);
    let used = press.update(0.3, a, 0.5, true, true);
    for (let i = 0; i < 5 && !used; i++) used = press.update(0.1, a, 0.5, true, false);
    expect(used).toBe(true);
    expect(press.update(0.6, a, 0.5, true, false)).toBe(false);
  });

  it('does not carry a held key over to the next thing', () => {
    const press = new UsePress(), a = {}, b = {};
    press.update(0.1, a, 0.5, true, true);
    expect(press.update(1, b, 0.5, true, false)).toBe(false);
    expect(press.progress).toBe(0);
  });
});

const body = (id: number, over: object = {}): EntityRef => ({
  id, kind: 'npc', position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), ...over,
}) as EntityRef;
const seat = (x: number, z: number, over: Partial<WorldSpot> = {}): WorldSpot => ({ kind: 'seat', position: [x, 0.45, z], yaw: 0, ...over });

describe('spots', () => {
  it('gives a seat to one body only and takes it back once', () => {
    const spots = new SpotRegistry(), a = seat(1, 0), b = seat(2, 0);
    spots.add([a, b]);
    const leave = spots.claim(a, body(1))!;
    expect(spots.claim(a, body(2))).toBeNull();
    expect(spots.nearestFree(0, 0, 5, () => true)).toBe(b);
    leave();
    const second = spots.claim(a, body(2));
    leave();
    expect(second).not.toBeNull();
    expect(spots.isFree(a)).toBe(false);
  });

  it('frees the seats of the dead and the vanished', () => {
    const gone = new Set<EntityRef>(), spots = new SpotRegistry((who) => gone.has(who)), a = seat(0, 0), dead = body(1, { alive: true }), left = body(2);
    spots.add([a]);
    spots.claim(a, dead);
    (dead as { alive: boolean }).alive = false;
    expect(spots.isFree(a)).toBe(true);
    spots.claim(a, left);
    gone.add(left);
    expect(spots.claim(a, body(3))).not.toBeNull();
  });

  it('moves with the ferry', () => {
    const spots = new SpotRegistry(), ferry = body(9, { position: { x: 100, y: 2, z: 0 }, yaw: Math.PI / 2 });
    const bow = seat(0, -10, { on: ferry });
    const remove = spots.add([bow, seat(3, 0)]);
    // Bow towards the west after a quarter turn to the left.
    const p = spots.place(bow, { x: 0, y: 0, z: 0, yaw: 0 });
    expect(p.x).toBeCloseTo(90);
    expect(p.y).toBeCloseTo(2.45);
    expect(p.yaw).toBeCloseTo(Math.PI / 2);
    expect(spots.near(90, 0, 1)).toEqual([bow]);
    ferry.position.x === 100 && ((ferry.position as { x: number }).x = 500);
    expect(spots.near(90, 0, 1)).toEqual([]);
    expect(spots.near(490, 0, 1, 'bin')).toEqual([]);
    expect(spots.near(490, 0, 1, 'seat')).toEqual([bow]);
    remove();
    expect(spots.size).toBe(0);
  });
});

describe('dialog queue', () => {
  const ask = (tr: string): DialogOptions => ({ text: { tr, en: tr }, options: [{ text: { tr: 'Evet', en: 'Yes' } }] });

  it('shows one after the other, a follow-up question first', async () => {
    const shown: string[] = [];
    let answer: (i: number) => void = () => {};
    const queue = new DialogQueue((d, done) => {
      shown.push(d.text.tr);
      answer = done;
      return () => shown.push(`-${d.text.tr}`);
    });
    const first = queue.ask(ask('a')).then((i) => (void queue.ask(ask('a2')), i));
    const second = queue.ask(ask('b'));
    expect(shown).toEqual(['a']);
    answer(0);
    expect(await first).toBe(0);
    await new Promise((r) => setTimeout(r));
    expect(shown).toEqual(['a', '-a', 'a2']);
    answer(0);
    await new Promise((r) => setTimeout(r));
    expect(shown.at(-1)).toBe('b');
    queue.closeAll();
    expect(await second).toBe(-1);
    expect(queue.open).toBe(false);
  });

  it('refuses more than six answers', () => {
    const queue = new DialogQueue(() => () => {});
    expect(() => queue.ask({ text: { tr: '', en: '' }, options: Array(7).fill({ text: { tr: 'x', en: 'x' } }) })).toThrow();
  });
});
