import { describe, expect, it, vi } from 'vitest';
import type { GameContext, LocalText, RoadGraphService } from '@contracts';
import type { PhoneApp } from '@contracts/ext/phone.ts';
import type { TransitStop } from '@contracts/ext/transit.ts';
import { SeededRng } from '@core';
import { nearest } from './apps/transit.ts';
import { temperature } from './apps/weather.ts';
import { starts } from './bring.ts';
import { meter } from './cab.ts';
import { MENUS } from './errands.ts';
import { GULL_X, GullSim } from './gull/sim.ts';
import { ICONS } from './icons.ts';
import { Inbox } from './inbox.ts';
import type { AppMaker, Kit } from './kit.ts';
import { WARNINGS } from './senders.ts';

const context = (services: Record<string, unknown> = {}): GameContext => ({ events: { emit: vi.fn(), on: () => () => {} }, services: { tryGet: (id: string) => services[id] } }) as unknown as GameContext;
const words = (tr: string): LocalText => ({ tr, en: tr });

describe('inbox', () => {
  it('keeps the same message once, counts what is new and forgets the buttons after an answer', () => {
    const inbox = new Inbox(context()), run = vi.fn();
    expect(inbox.add({ id: 'a', from: words('Elif'), text: words('Gel'), actions: [{ label: words('Tamam'), run }] })).toBe(true);
    expect(inbox.add({ id: 'a', from: words('Elif'), text: words('Gel') })).toBe(false);
    inbox.add({ from: words('Annem'), text: words('Atkın?') });
    inbox.add({ from: words('Elif'), text: words('Geliyorum') }, true);
    expect(inbox.unread).toBe(2);
    inbox.read(words('Elif'));
    expect(inbox.unread).toBe(1);
    expect(inbox.actions('a')).toHaveLength(1);
    inbox.answered('a');
    expect(inbox.actions('a')).toHaveLength(0);
  });
  it('does not grow for ever', () => {
    const inbox = new Inbox(context());
    for (let i = 0; i < 300; i++) inbox.add({ from: words('Şehir'), text: words(String(i)) });
    expect(inbox.list.length).toBeLessThanOrEqual(80);
    expect(inbox.list.at(-1)?.text.tr).toBe('299');
  });
});

it('every app file makes a complete app with its own id and place', () => {
  const files = import.meta.glob<AppMaker>('./apps/*.ts', { eager: true, import: 'default' });
  const apps: PhoneApp[] = Object.values(files).map((make) => make({ inbox: { unread: 0 } } as unknown as Kit));
  expect(apps.length).toBeGreaterThanOrEqual(12);
  expect(new Set(apps.map((a) => a.id)).size).toBe(apps.length);
  expect(new Set(apps.map((a) => a.order)).size).toBe(apps.length);
  expect(apps.filter((a) => a.order < 10)).toHaveLength(4);
  for (const a of apps) expect(a.title.tr && a.title.en && a.icon && a.color).toBeTruthy();
});

it('the meter: never under the shortest fare, longer and slower costs more', () => {
  const price = (id: string): number => ({ 'fare.taxi-start': 65, 'fare.taxi-km': 44, 'fare.taxi-min': 210, 'fare.taxi-minute': 9 })[id]!;
  expect(meter(300, 20, price)).toBe(210);
  expect(meter(10000, 0, price)).toBe(505);
  expect(meter(10000, 600, price)).toBe(595);
});

it('a taxi starts on a real lane, neither beside the player nor at the other end of town', () => {
  const edges = [{ at: 20, class: 'secondary' }, { at: 160, class: 'secondary' }, { at: 170, class: 'footway' }, { at: 180, class: 'service' }, { at: 260, class: 'residential' }, { at: 700, class: 'primary' }];
  const roads = { edgesNear: () => edges.map((_, i) => i), edge: (i: number) => ({ class: edges[i]!.class, length: 60, lanesForward: 1, lanesBackward: 0 }), sample: (l: { edge: number }) => ({ x: edges[l.edge]!.at, y: 0, z: 0, yaw: 0 }) } as unknown as RoadGraphService;
  expect(starts(roads, 0, 0).map((s) => s.distance)).toEqual([160, 260, 180]);
});

it('stops: nearest first, both platforms of a stop count once', () => {
  const stop = (id: string, x: number, name = id, line = 'T1'): TransitStop => ({ id, name: words(name), kind: 'tram', line, position: [x, 0, 0] });
  expect(nearest([stop('c', 900), stop('a1', 100, 'Karaköy'), stop('a2', 110, 'Karaköy'), stop('b', 400)], 0, 0, 3).map((s) => s.id)).toEqual(['a1', 'b', 'c']);
});

it('January is cold, August is warm, snow never falls at 20 degrees', () => {
  expect(temperature(1, 4, 'clear')).toBeLessThan(9);
  expect(temperature(8, 15, 'clear')).toBeGreaterThan(28);
  expect(temperature(1, 12, 'snow')).toBeLessThan(2);
});

it('menus, warnings and signs are complete', () => {
  for (const m of MENUS) expect(m.dishes.length).toBeGreaterThan(0);
  for (const w of Object.values(WARNINGS)) expect(w.tr && w.en).toBeTruthy();
  for (const i of Object.values(ICONS)) expect(i).not.toContain('NaN');
});

describe('simit snatcher', () => {
  const play = (pilot: (sim: GullSim) => boolean, seconds: number): GullSim => {
    const sim = new GullSim(new SeededRng('test'), 0.55);
    for (let t = 0; t < seconds && !sim.over; t += 1 / 60) sim.step(1 / 60, pilot(sim));
    return sim;
  };
  it('who does nothing sinks to the railing and earns little, who aims earns a lot', () => {
    const lazy = play(() => false, 40), clever = play((s) => {
      const simit = s.things.filter((t) => t.kind === 'simit' && !t.gone && t.x > GULL_X - 0.02).sort((a, b) => a.x - b.x)[0];
      const danger = s.things.find((t) => (t.kind === 'crow' || t.kind === 'kite') && t.x > GULL_X - 0.08 && t.x < GULL_X + 0.3 && Math.abs(t.y - s.y) < 0.16);
      const goal = danger ? (danger.y > 0.42 ? danger.y - 0.24 : danger.y + 0.24) : (simit?.y ?? 0.5);
      return s.y + s.vy * 0.18 > goal;
    }, 40);
    expect(clever.score).toBeGreaterThan(lazy.score + 8);
    expect(clever.time).toBeGreaterThan(20);
  });
  it('gets faster, ends after three bumps, never leaves the picture', () => {
    const sim = play((s) => s.time % 1 < 0.45, 400);
    expect(sim.over).toBe(true);
    expect(sim.y).toBeGreaterThan(0);
    expect(sim.y).toBeLessThan(1);
    const early = new GullSim(new SeededRng(1), 1);
    expect(early.speed).toBe(1);
  });
});
