import { describe, expect, it, vi } from 'vitest';
import type { GameContext, Logger } from '@contracts';
import { Autosave } from './autosave.ts';
import { checksum, pack, unpack, type SaveFile } from './save-file.ts';
import { Saves, type LoadResult } from './saves.ts';
import { LastPlace, playerSection, worldSection } from './sections.ts';
import { comparison } from './statistics/comparison.ts';
import { Tracker, wayOf } from './statistics/tracker.ts';
import { MemoryStore, openStore, TextStore } from './store.ts';

const log: Logger = { debug() {}, info() {}, warn() {}, error: vi.fn() };

function desk(store = new MemoryStore()) {
  const results: LoadResult[] = [];
  let clock = 1000;
  const open = (): Saves => new Saves({ store: Promise.resolve(store), log, label: () => 'Kuzguncuk', now: () => clock++, loaded: (_, r) => results.push(r), written() {} });
  return { store, open, results };
}
const box = (value: unknown) => ({ value, save() { return this.value; }, load(d: unknown) { this.value = d; } });

describe('save file', () => {
  it('goes there and back', () => {
    const sections = { a: { text: 'Şişli ığdır 🐈', n: 1.5 }, b: [1, null] };
    expect(unpack(pack(sections, 1, 'x'))).toEqual(sections);
  });

  it('notices every kind of damage', () => {
    const file = pack({ money: 500 }, 1, 'x');
    const bad: unknown[] = [undefined, null, 'x', 7, [], {}, { ...file, body: file.body.replace('500', '900') }, { ...file, body: file.body.slice(0, -1) }, { ...file, checksum: '' }, { ...file, version: 0 }, { ...file, format: 'other' }, { ...file, date: NaN },
      { ...file, body: '[]', checksum: checksum('[]') }, { ...file, body: '{', checksum: checksum('{') }];
    for (const b of bad) expect(unpack(b), JSON.stringify(b)).toBeNull();
  });

  it('brings old saves up to date step by step and reads newer ones as they are', () => {
    const steps = [(s: Record<string, unknown>) => ({ ...s, coins: s.money, money: undefined }), (s: Record<string, unknown>) => ({ ...s, coins: (s.coins as number) * 100 })];
    const old = pack({ money: 5 }, 1, 'x', []);
    expect(old.version).toBe(1);
    expect(unpack(old, steps)).toEqual({ coins: 500, money: undefined });
    expect(unpack(pack({ coins: 7 }, 1, 'x', steps.slice(0, 1)), steps)).toEqual({ coins: 700 });
    expect(unpack(pack({ coins: 7 }, 1, 'x', steps), [])).toEqual({ coins: 7 });
    expect(unpack(old, [() => { throw new Error('no'); }])).toBeNull();
  });
});

/** `localStorage`, as far as a store needs it. */
function smallStore(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; }, key: (i) => [...map.keys()][i] ?? null, clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, String(v)), removeItem: (k) => void map.delete(k),
  };
}

describe('the store without IndexedDB', () => {
  it('keeps saves apart from what else lies there', async () => {
    const at = smallStore(), store = new TextStore(at), save = pack({ money: 5 }, 1, 'Şişli');
    at.setItem('settings', '{}');
    await store.put('1', save);
    await store.put('auto', save);
    await store.remove('auto');
    expect(await store.keys()).toEqual(['1']);
    expect(unpack(await store.get('1'))).toEqual({ money: 5 });
    expect(await store.get('2')).toBeUndefined();
    expect(at.getItem('settings')).toBe('{}');
  });

  it('is taken only where there is no other', async () => {
    vi.stubGlobal('localStorage', smallStore());
    expect(await openStore()).toBeInstanceOf(TextStore);
    vi.stubGlobal('localStorage', undefined);
    expect(await openStore()).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('saves', () => {
  it('round trip through a new session, newest slot first', async () => {
    const { open } = desk();
    const one = open(), money = box(100);
    one.section('money', money);
    await one.save('1');
    money.value = 250;
    await one.save('auto');
    const two = open(), again = box(0);
    two.section('money', again);
    expect((await two.slots()).map((s) => s.slot)).toEqual(['1', 'auto']);
    expect(await two.load()).toBe(true);
    expect(again.value).toBe(250);
    expect(await two.load('1')).toBe(true);
    expect(again.value).toBe(100);
  });

  it('writes to the slot the player chose last, never by itself over an old one', async () => {
    const { open } = desk();
    const s = open();
    await s.save();
    expect((await s.slots()).map((x) => x.slot)).toEqual(['auto']);
    await s.save('2');
    await s.save();
    expect((await s.slots()).map((x) => [x.slot, x.date])).toEqual([['2', 1002], ['auto', 1000]]);
  });

  it('keeps sections nobody claims and hands them to modules that come late', async () => {
    const { open } = desk();
    const a = open();
    a.section('garage', box(['fairy chimney']));
    a.section('money', box(1));
    await a.save('1');
    const b = open();
    b.section('money', box(0));
    await b.load('1');
    await b.save('1');
    const c = open();
    await c.load('1');
    const late = box(null);
    c.section('garage', late);
    expect(late.value).toEqual(['fairy chimney']);
  });

  it('two modules with the same section: the first one keeps it', async () => {
    const { open } = desk();
    const s = open(), first = box(1), second = box(2);
    s.section('player', first);
    s.section('player', second)();
    await s.save('1');
    first.value = 0;
    await s.load('1');
    expect([first.value, second.value]).toEqual([1, 2]);
  });

  it('falls back to the save before a damaged one, then gives up quietly', async () => {
    const { open, store, results } = desk();
    const s = open(), money = box(1);
    s.section('money', money);
    await s.save('1');
    money.value = 2;
    await s.save('1');
    const broken = { ...(store.map.get('1') as SaveFile), checksum: 'nope' };
    store.map.set('1', broken);
    expect(await s.load('1')).toBe(true);
    expect(money.value).toBe(1);
    store.map.set('1~', 'rubbish');
    money.value = 9;
    expect(await s.load('1')).toBe(false);
    expect(money.value).toBe(9);
    expect(await s.load('3')).toBe(false);
    expect(await s.slots()).toEqual([]);
    expect(results).toEqual(['backup', 'damaged', 'empty']);
    // A damaged file never becomes the backup, and the slot works again.
    await s.save('1');
    expect(await s.load('1')).toBe(true);
  });

  it('one failing section spoils neither saving nor loading', async () => {
    const { open } = desk();
    const s = open(), good = box(5);
    const circle: Record<string, unknown> = {};
    circle.self = circle;
    s.section('throws', { save() { throw new Error('x'); }, load() { throw new Error('y'); } });
    s.section('circle', { save: () => circle, load() {} });
    s.section('later', { save: () => 1, load: () => Promise.reject(new Error('z')) });
    s.section('good', good);
    await s.save('1');
    good.value = 0;
    expect(await s.load('1')).toBe(true);
    expect(good.value).toBe(5);
  });

  it('exports, imports and refuses foreign files', async () => {
    const { open } = desk();
    const s = open(), money = box(42);
    s.section('money', money);
    await s.save('1');
    const file = (await s.exportFile('1'))!;
    expect(await s.importFile(file, '3')).toBe(true);
    money.value = 0;
    await s.load('3');
    expect(money.value).toBe(42);
    for (const text of ['', '{}', 'null', (await file.text()).replace('42', '43')]) expect(await s.importFile(new Blob([text]), '2')).toBe(false);
    expect(await s.exportFile('2')).toBeNull();
    await s.remove('1');
    expect((await s.slots()).map((x) => x.slot)).toEqual(['3']);
  });

  it('a storage that fails is an error for the caller, not a broken queue', async () => {
    const { open, store } = desk();
    const s = open(), put = store.put;
    store.put = () => Promise.reject(new Error('disk full'));
    await expect(s.save('1')).rejects.toThrow('disk full');
    store.put = put;
    await expect(s.save('1')).resolves.toBeUndefined();
  });
});

describe('autosave', () => {
  const run = (a: Autosave, seconds: number, calm = true): void => {
    for (let i = 0; i < seconds; i++) a.update(1, calm);
  };
  it('every four minutes, sooner when asked, never in danger', () => {
    const save = vi.fn(), a = new Autosave(save);
    run(a, 239);
    expect(save).toHaveBeenCalledTimes(0);
    run(a, 2);
    expect(save).toHaveBeenCalledTimes(1);
    a.request();
    run(a, 25);
    expect(save).toHaveBeenCalledTimes(2);
    run(a, 400, false);
    expect(save).toHaveBeenCalledTimes(2);
    a.hurt();
    run(a, 11);
    expect(save).toHaveBeenCalledTimes(2);
    run(a, 5);
    expect(save).toHaveBeenCalledTimes(3);
  });
});

function city() {
  const player = {
    mode: 'foot', grounded: true, position: { x: 10, y: 4, z: -20 }, yaw: 1, health: 60, maxHealth: 100, armor: 20, hunger: 0.4, stamina: 0.7,
    character: { look: { hair: {}, top: {}, skin: '#caa' }, setLook: vi.fn() }, teleport: vi.fn(() => Promise.resolve()),
  };
  const interiors = { current: null as string | null };
  const environment = { timeOfDay: 21.5, weather: 'lodos', date: { year: 2026, month: 11, day: 3 }, setTime: vi.fn(), setWeather: vi.fn(), setDate: vi.fn() };
  const services: Record<string, unknown> = { player, interiors, environment };
  return { ctx: { services: { tryGet: (n: string) => services[n] } } as unknown as GameContext, player, interiors, environment };
}

describe('core sections', () => {
  it('player: place, body and look come back', async () => {
    const { ctx, player } = city();
    const io = playerSection(ctx, new LastPlace(ctx)), data = JSON.parse(JSON.stringify(io.save()));
    Object.assign(player, { health: 5, hunger: 1, armor: 0 });
    await io.load(data);
    expect([player.health, player.armor, player.hunger]).toEqual([60, 20, 0.4]);
    expect(player.teleport).toHaveBeenCalledWith([10, 4, -20], 1);
    expect(player.character.setLook).toHaveBeenCalled();
  });

  it('player: a room is saved as the street before it, the air as the ground', async () => {
    const { ctx, player, interiors } = city();
    const place = new LastPlace(ctx), io = playerSection(ctx, place);
    place.note();
    interiors.current = 'home';
    player.position = { x: 9000, y: -500, z: 9000 };
    expect(io.save()).toMatchObject({ place: { x: 10, z: -20 } });
    interiors.current = null;
    player.mode = 'parachute';
    await io.load(JSON.parse(JSON.stringify(io.save())));
    expect(player.teleport).toHaveBeenCalledWith({ x: 9000, z: 9000 }, 1);
  });

  it('nonsense does not hurt', async () => {
    const { ctx, player, environment } = city();
    const io = playerSection(ctx, new LastPlace(ctx)), world = worldSection(ctx);
    for (const bad of [null, 3, [], {}, { health: NaN, hunger: 'x', place: { x: 'a', z: null } }, { health: -50, look: 4 }]) {
      await io.load(bad);
      world.load(bad);
    }
    expect(player.health).toBe(10);
    expect(player.teleport).not.toHaveBeenCalled();
    world.load({ hours: 99, weather: 'meteors', date: { year: 1.5 } });
    expect(environment.setTime).toHaveBeenCalledWith(3);
    expect(environment.setWeather).not.toHaveBeenCalled();
    expect(environment.setDate).not.toHaveBeenCalled();
  });
});

describe('statistics', () => {
  const mover = () => ({ mode: 'foot', vehicle: null as never, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 } });

  it('measures ways and ignores teleports', () => {
    const t = new Tracker(), p = mover();
    for (let i = 0; i < 600; i++) {
      p.position.x += 1.5 / 60;
      t.update(1 / 60, p);
    }
    expect(t.walked).toBeGreaterThan(14.3);
    expect(t.walked).toBeLessThan(15.1);
    const before = t.walked;
    p.position.x += 5000;
    for (let i = 0; i < 30; i++) t.update(1 / 60, p);
    expect(t.walked).toBeCloseTo(before, 0);
  });

  it('knows who drives', () => {
    const p = { mode: 'vehicle', vehicle: { def: { kind: 'boat' as const }, driver: null as unknown } };
    expect(wayOf(p)).toBe('ridden');
    p.vehicle.driver = p;
    expect(wayOf(p)).toBe('sailed');
    expect(wayOf({ mode: 'foot', vehicle: null, carrier: {} })).toBe('ridden');
    expect(wayOf({ mode: 'dead', vehicle: null })).toBeNull();
  });

  it('counts, saves and restores, whatever the file says', () => {
    const t = new Tracker();
    t.add('item:simit', 3);
    t.add('item:tea', 8);
    t.add('spent', NaN);
    t.add('spent', -4);
    expect(t.top('item:', 1)).toEqual([{ key: 'tea', count: 8 }]);
    const u = new Tracker();
    u.load(JSON.parse(JSON.stringify(t.save())));
    expect([u.count('item:simit'), u.count('spent')]).toEqual([3, 0]);
    u.load({ walked: 'far', counts: { a: null, b: 2 }, districts: [1, 'galata'] });
    expect([u.walked, u.count('b'), [...u.districts]]).toEqual([0, 2, ['galata']]);
    u.load(null);
    expect(u.count('b')).toBe(0);
  });

  it('compares with something known', () => {
    expect(comparison(1500).tr).toBe('İstiklal’i boydan boya yürüyecek kadar yol.');
    expect(comparison(1500 * 3).tr).toContain('3 kez');
    expect(comparison(10).en).toMatch(/set out/);
  });
});
