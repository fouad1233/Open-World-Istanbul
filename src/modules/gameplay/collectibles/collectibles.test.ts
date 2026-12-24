import type { DistrictManifest, GameContext } from '@contracts';
import { Services } from '@core';
import { describe, expect, it } from 'vitest';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { catalogue, REWARDS, TOTAL } from './catalogue.ts';
import { Collection } from './collection.ts';

const districts = Object.values(import.meta.glob<DistrictManifest>('/src/content/districts/*/district.json', { eager: true, import: 'default' }));

function game(list: DistrictManifest[]) {
  const services = new Services(), provide = services.provide.bind(services) as (n: string, s: unknown) => void, events: Array<[string, never]> = [], state = { money: 1000 };
  provide('world', { districts: new Map(list.map((d) => [d.id, d])), toLocal: ([lat, lon]: [number, number]) => ({ x: (lon - pack.origin[1]!) * 84109, z: (pack.origin[0]! - lat) * 111054 }), groundHeight: () => 1 });
  provide('player', { position: { x: 0, y: 1, z: 0 } });
  provide('economy', { earn: (n: number) => (state.money += n), spend: (n: number) => (state.money >= n ? ((state.money -= n), true) : false) });
  const ctx = { services, events: { emit: (e: string, p: never) => events.push([e, p]) } } as unknown as GameContext, c = new Collection(ctx);
  c.rebuild();
  return { c, events, state };
}

describe('collectibles', () => {
  it('are 100, 50 and 30, with or without districts, all with their own id and inside the map', () => {
    const list = catalogue(districts, new Set());
    for (const kind of ['bead', 'photo', 'cassette'] as const) expect(list.filter((i) => i.kind === kind).length, kind).toBe(TOTAL[kind]);
    expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
    for (const { at: [lat, lon], hint, id } of list) {
      expect(lat > pack.bounds.south && lat < pack.bounds.north && lon > pack.bounds.west && lon < pack.bounds.east, id).toBe(true);
      expect(hint.tr.length * hint.en.length, id).toBeGreaterThan(0);
    }
    expect(catalogue([], new Set()).length).toBeGreaterThan(100);
  });
  it('keeps what was found when districts bring new ones', () => {
    const { c } = game([]), first = c.all.filter((t) => t.kind === 'bead').at(-1)!;
    c.take(first);
    expect(catalogue(districts, new Set([first.id])).some((i) => i.id === first.id)).toBe(true);
  });
  it('counts once, rewards at ten, saves and loads', () => {
    const { c, events, state } = game(districts), beads = c.all.filter((t) => t.kind === 'bead');
    for (const t of beads.slice(0, 10)) c.take(t);
    c.take(beads[0]!);
    expect(c.found('bead')).toBe(10);
    expect(events.filter(([e]) => e === 'collectible:found').length).toBe(10);
    expect(state.money).toBe(1000 + REWARDS.bead[0]!.money);
    const other = game(districts).c;
    other.load(JSON.parse(JSON.stringify(c.save())));
    expect(other.found('bead')).toBe(10);
  });
  it('sells the nearest hint, never the same twice, never on credit', () => {
    const { c, state } = game(districts), a = c.buyHint('bead')!, b = c.buyHint('bead')!;
    expect(a.id).not.toBe(b.id);
    expect(Math.hypot(a.position.x, a.position.z)).toBeLessThanOrEqual(Math.hypot(b.position.x, b.position.z));
    state.money = 5;
    expect(c.buyHint('bead')).toBe(null);
    expect(c.marked.size).toBe(2);
  });
});
