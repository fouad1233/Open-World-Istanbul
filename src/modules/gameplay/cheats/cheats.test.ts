import { describe, expect, it, vi } from 'vitest';
import type { CheatDef, GameContext } from '@contracts';
import { choose } from './bring/bringer.ts';
import { placeOnLand, placeOnWater, whereabouts, type Ground } from './bring/places.ts';
import { Cheats } from './cheats.ts';
import { finds } from './console/page.ts';
import { Matcher, plain } from './matcher.ts';

vi.mock('./console/console.css', () => ({}));

const packs = Object.values(import.meta.glob<{ default: readonly CheatDef[] }>('/src/content/cheats/*/index.ts', { eager: true })).flatMap((p) => [...p.default]);
const typed = packs.flatMap((c) => [c.code, ...(c.aliases ?? [])]);

/** Answers everything with something harmless; lists come out empty, numbers finite. */
function stub(over: Record<string, unknown> = {}): never {
  const target = (() => stub()) as unknown as Record<string | symbol, unknown>;
  return new Proxy(target, {
    get(t, key) {
      if (key in over) return over[key as string];
      if (key === 'then') return undefined;
      if (key === Symbol.iterator) return function* () {};
      if (key === Symbol.toPrimitive) return () => 1;
      return (t[key] ??= stub());
    },
    set: (t, key, v) => ((over[key as string] = v), (t[key] = v), true),
  }) as never;
}

function game(services: Record<string, unknown> | null) {
  const events: Array<{ name: string; data: unknown }> = [], errors: unknown[] = [];
  const ctx = {
    events: { emit: (name: string, data: unknown) => events.push({ name, data }), on: () => () => {} },
    log: () => ({ warn: (...a: unknown[]) => errors.push(a), error: (...a: unknown[]) => errors.push(a), info() {}, debug() {} }),
    settings: { get: () => 1, set() {} }, time: { scale: 1 },
    services: { has: (n: string) => !!services && (n in services), get: (n: string) => services![n], tryGet: (n: string) => services?.[n] },
  } as unknown as GameContext;
  const cheats = new Cheats(ctx, { bring: async () => {}, rain() {}, disco() {} });
  if (services) services.cheats = cheats;
  for (const c of packs) cheats.register(c);
  return { cheats, events, errors };
}

function everything(): Record<string, unknown> {
  const place = { position: { x: 0, y: 0, z: 0 }, yaw: 0, velocity: { x: 0, y: 0, z: 0 } }, tags = new Set<string>();
  const look = { hat: null, top: {}, bottom: {}, height: 1.7, build: 0.4 }, handle = { look, setLook() {}, hold() {}, play() {}, headSize: 1 };
  const vehicle = { ...place, id: 1, tags, def: { kind: 'car', colors: ['#fff'] }, repair() {}, explode() {}, paint() {}, body: { linvel: () => place.velocity, setLinvel() {}, mass: () => 1000, applyImpulse() {} } };
  const npc = { ...place, id: 3, tags, handle, alive: true, command() {}, release() {} }, weapon = { id: 'w', kind: 'pistol', price: 5, magazine: 8 };
  return {
    player: stub({ ...place, character: handle, vehicle, health: 1, maxHealth: 100, hunger: 0.5, teleport: async () => {} }),
    world: stub({ toLocal: () => ({ x: 0, z: 0 }), surfaceHeight: () => 0 }), map: stub({ waypoint: { x: 1, z: 1 } }),
    vehicles: stub({ all: new Set([vehicle, { ...vehicle }]), nearest: () => vehicle }), npcs: stub({ all: new Set([npc]) }), entities: stub({ nearest: () => npc }),
    characters: stub({ archetypes: new Map([['simitci', {}]]), randomLook: () => look }), combat: stub({ weapons: new Map([['w', weapon]]), current: { def: weapon, ammo: 0 } }),
    animals: stub({ all: new Set() }), inventory: stub({ items: new Map([['simit', {}], ['tea', {}]]) }), radio: stub({ stations: [{ id: 'a' }] }),
    environment: stub({ timeScale: 1 }), wanted: stub({ level: 1 }), physics: stub({ world: { gravity: { y: -9.81 } } }), roads: { signal: () => 'red' },
    vfx: stub(), render: stub({ renderer: { domElement: { style: {} } } }), camera: stub({ yaw: 0 }), economy: stub(), audio: stub(),
  };
}

describe('codes', () => {
  it('are at least ninety, in capital letters, with a Turkish and an English name', () => {
    expect(packs.length).toBeGreaterThanOrEqual(90);
    for (const c of packs) {
      expect(c.aliases?.length, c.code).toBeGreaterThan(0);
      expect(c.name.tr && c.name.en, c.code).toBeTruthy();
    }
    for (const t of typed) expect(t).toMatch(/^[A-Z]{3,24}$/);
  });

  it('are unique and none is a part of another one', () => {
    const inside = typed.flatMap((a, i) => typed.flatMap((b, k) => (i !== k && b.includes(a) ? [`${a} in ${b}`] : [])));
    expect(inside).toEqual([]);
  });

  it('do not start with keys one walks with', () => {
    expect(typed.filter((t) => /^[WASD]{4}/.test(t))).toEqual([]);
  });
});

describe('matcher', () => {
  const type = (m: Matcher, text: string, at = 0, gap = 0.1): string[] => [...text].map((l, i) => m.letter(l, at + i * gap)).filter((c): c is string => c !== null);

  it('finds every code and alias in the middle of other letters', () => {
    const m = new Matcher();
    for (const c of packs) for (const t of [c.code, ...(c.aliases ?? [])]) m.add(t, c.code);
    for (const c of packs) for (const t of [c.code, ...(c.aliases ?? [])]) {
      m.letter('q', -100);
      expect(type(m, `wwdqx${t.toLowerCase()}`), t).toEqual([c.code]);
    }
  });

  it('prefers the longest code, forgets after two seconds, reads Turkish letters', () => {
    const m = new Matcher();
    for (const c of ['KAR', 'BUKAR', 'SISLI']) m.add(c, c);
    expect(type(m, 'bukar')).toEqual(['BUKAR']);
    expect(type(m, 'kar', 10, 2.5)).toEqual([]);
    expect(type(m, 'şışlı', 30)).toEqual(['SISLI']);
    expect(plain('Işık Çağı, Öğün')).toBe('ISIKCAGIOGUN');
  });

  it('knows what may come next', () => {
    const m = new Matcher();
    for (const c of ['GALATA', 'GECE']) m.add(c, c);
    m.letter('g', 0);
    expect([...m.next(0)]).toEqual(['A', 'E']);
    m.letter('a', 0.1);
    expect(m.started(0.2)).toBe('GA');
    expect(m.started(3)).toBe('');
  });
});

describe('running', () => {
  it('every cheat works against stubs, twice, and leaves no switch on', async () => {
    const { cheats, events, errors } = game(everything());
    for (const c of packs) {
      const before = events.length;
      for (let i = 0; i < 2; i++) {
        expect(cheats.run(c.code)).toBe(true);
        await new Promise((done) => setTimeout(done));
        cheats.update(10);
      }
      expect(events.slice(before).filter((e) => e.name === 'cheat:used').length, `${c.code} ${JSON.stringify(events.slice(before))}`).toBe(2);
    }
    expect(errors).toEqual([]);
    expect([...cheats.active]).toEqual([]);
    expect(cheats.usedCount).toBe(packs.length * 2);
  });

  it('says politely what is missing', () => {
    const { cheats, events } = game({});
    for (const c of packs.filter((p) => p.needs)) cheats.run(c.code);
    expect(cheats.active.size).toBe(0);
    expect(events.every((e) => e.name === 'ui:toast')).toBe(true);
    expect((events[0]!.data as { text: { tr: string } }).text.tr).toMatch(/^Hile doğru ama .* henüz şehre gelmedi\.$/);
  });

  it('one switch of a group turns the others off, and everything goes off at once', () => {
    const { cheats } = game(everything());
    cheats.run('SIYAHTRAFIK');
    cheats.run('PEMBETRAFIK');
    cheats.run('OLUMSUZ');
    expect([...cheats.active]).toEqual(['PEMBETRAFIK', 'OLUMSUZ']);
    expect(cheats.powers).toMatchObject({ trafficPaint: '#ff5fa8', immortal: true });
    cheats.run('tövbeler');
    expect(cheats.active.size).toBe(0);
    expect(cheats.powers).toMatchObject({ trafficPaint: null, immortal: false });
  });

  it('the search of the cheat book understands names and codes', () => {
    const taxi = packs.find((c) => c.code === 'TAKSIGEL')!;
    expect(finds(taxi, 'sarı')).toBe(true);
    expect(finds(taxi, 'taksi')).toBe(true);
    expect(finds(taxi, 'vapur')).toBe(false);
  });
});

describe('bringing vehicles', () => {
  const open: Ground = { stand: () => 0, road: () => null, depth: (_, z) => (z < -80 ? 12 : 0) };
  const size = { length: 4.5, width: 1.8 };

  it('puts a car in front of the player, side on, with room between', () => {
    const p = placeOnLand(open, { x: 0, z: 0 }, 0, size)!;
    expect(p.z).toBeLessThan(-4);
    expect(Math.abs(p.x)).toBeLessThan(1);
    expect(p.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('follows the road and avoids what is taken', () => {
    const road: Ground = { ...open, road: () => 0.2, stand: (_, z) => (z > -15 ? null : 1) };
    const p = placeOnLand(road, { x: 0, z: 0 }, 0, size)!;
    expect(p.z).toBeLessThanOrEqual(-15);
    expect(p.yaw).toBeCloseTo(0.2);
    expect(placeOnLand({ ...open, stand: () => null }, { x: 0, z: 0 }, 0, size)).toBeNull();
  });

  it('finds water for the whole ferry', () => {
    const p = placeOnWater(open, { x: 0, z: 0 }, Math.PI, { length: 67, width: 12.6 }, 2.5)!;
    expect(p.z).toBeLessThan(-80 - 12.6 / 2);
    expect(p.distance).toBeLessThan(200);
    expect(whereabouts({ x: 0, z: 0 }, p).tr).toMatch(/metre ötede/);
    expect(placeOnWater({ ...open, depth: () => 0 }, { x: 0, z: 0 }, 0, size, 1)).toBeNull();
  });

  it('takes the wished vehicle, else one of the class, a different one every time', () => {
    const list = [{ id: 'a', class: 'super', kind: 'car' }, { id: 'b', class: 'super', kind: 'car' }, { id: 'c', class: 'taxi', kind: 'car', tags: ['x'] }] as never[];
    expect(choose(list, { ids: ['c'] }, 5)?.id).toBe('c');
    expect(choose(list, { classes: ['super'] }, 0)?.id).toBe('a');
    expect(choose(list, { classes: ['super'] }, 1)?.id).toBe('b');
    expect(choose(list, { tags: ['nothing'], classes: ['race'] }, 0)).toBeNull();
  });
});
