import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QualityLevel } from '@contracts';
import type { Answer } from './fit-memory.ts';
import { FULL_HD, MACBOOK, type Machine, type Opener, SimulatedStart } from './simulated-start.ts';

/** Modules do not import each other; the test wants the real one. */
const [loading] = Object.values(import.meta.glob<{ Settled: new (frames: number, patience: number) => Opener }>('/src/modules/ui/loading/progress.ts', { eager: true }));
const start = (machine: Machine, guess?: QualityLevel): SimulatedStart => new SimulatedStart(machine, new loading!.Settled(12, 60), guess);

const KEY = 'owi.render.fit2', HOUR = 1 / 24, WQHD = { w: 2560, h: 1440, ratio: 1 };
const mac: Machine = { speed: 1, window: MACBOOK };
let shelf: Map<string, string>;

beforeEach(() => {
  shelf = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => shelf.set(k, v), removeItem: (k: string) => shelf.delete(k) });
});

const note = (pictures = 30): Answer => JSON.parse(shelf.get(KEY)!).fits[pictures] as Answer;
/** What a search leaves behind that nobody has finished. */
const guessed = (level: QualityLevel, days = 2 * HOUR): void => void shelf.set(KEY, JSON.stringify({ card: 'nvidia test', fits: { 30: { level, scale: 1, ms: 0, until: days * 86400e3 } } }));
/** Days a note is still believed, seen from the end of a start. */
const left = (s: SimulatedStart, pictures?: number): number => (note(pictures).until - s.now) / 86400e3;

describe('an answer that was measured', () => {
  it('survives five starts whose pictures take 60 ms for half a minute', () => {
    const first = start({ ...mac, street: 10 }).open().run(60), answer = note();
    expect(answer).toMatchObject({ level: 'medium', scale: 0.9 });
    expect(left(first)).toBeCloseTo(30, 1);
    for (let day = 1; day <= 5; day++) {
      // Now the street comes last, now the shaders.
      const later = start({ ...mac, day, street: day % 2 ? 30 : 5, shaders: day % 2 ? 5 : 30, processor: (t) => (t < 30 ? 60 : 8) });
      expect(later.searching).toBe(false);
      later.open().run(60);
      expect([later.levels, later.quality.scale]).toEqual([['medium'], 0.9]);
      expect(note()).toEqual(answer);
    }
    expect(start({ ...mac, day: 31 }).searching).toBe(true);
  });

  it('is not replaced because of one light moment, and a guess only for some days', () => {
    const light = (ms: number, t: number): number => (t > 30 && t < 30.3 ? 3.5 : ms), strong = { ...mac, speed: 1.5, window: WQHD, told: light };
    start(strong).open().run(60);
    expect(note()).toMatchObject({ level: 'medium', scale: 1.2 });
    guessed('medium');
    const s = start(strong).open().run(60);
    expect(note()).toMatchObject({ level: 'high', ms: 0 });
    expect(left(s)).toBeCloseTo(3, 1);
    // A clock that says next to nothing proves no room.
    guessed('medium');
    start({ ...strong, told: () => 0.1 }).open().run(60);
    expect(note().level).toBe('medium');
  });

  it('without a clock counts as well: no light moment replaces it, and it holds for its window', () => {
    let light = 1;
    const card = (window = FULL_HD): Machine => ({ get speed() { return 4 * light; }, window, clock: false });
    const s = start(card()).open(), answer = note();
    expect(answer).toMatchObject({ level: 'high', ms: 0 });
    light = 5;
    s.run(30);
    expect(note()).toEqual(answer);
    expect([start(card()).searching, start(card(WQHD)).searching]).toEqual([false, true]);
  });

  it('is written down again when the poorer preset was no faster, which is tried only once; a guess is not', () => {
    // The processor needs 60 ms from half a minute on, whatever is drawn.
    const busy: Machine = { ...mac, processor: (t) => (t > 30 ? 60 : 8) };
    let s = start(busy).open();
    const answer = note();
    s.run(120);
    expect(s.levels).toEqual(['high', 'medium', 'low', 'medium']);
    expect(note()).toEqual({ ...answer, held: true });
    expect(s.run(1200).levels.length).toBe(4);
    for (const day of [1, 2]) expect(start({ ...busy, day }).open().run(120).levels).toEqual(['medium']);
    guessed('medium');
    s = start(busy).open().run(120);
    expect(s.levels).toEqual(['medium', 'low', 'medium']);
    expect(note()).toMatchObject({ level: 'low', ms: 0 });
  });

  it('holds until the window is more than a third larger', () => {
    const small = { w: 1280, h: 720, ratio: 1 }, card: Machine = { speed: 1, window: small };
    start(card).open();
    expect(note().level).toBe('high');
    expect(start({ ...card, window: { w: 1024, h: 640, ratio: 1 } }).searching).toBe(false);
    const large = start({ ...card, window: WQHD });
    expect(large.searching).toBe(true);
    large.open();
    expect(note().level).toBe('low');
    for (const window of [WQHD, small]) expect(start({ ...card, window }).searching).toBe(false);
  });
});

describe('a card too weak for the guess it plays with', () => {
  it.each([0.2, 0.25, 0.3, 0.35, 0.4, 0.5])('%d of an M1 comes to a preset it can hold, is not sent back, and is measured some days later', (speed) => {
    guessed('high');
    const weak: Machine = { speed, window: FULL_HD }, s = start(weak).open().run(90), order = ['ultra', 'high', 'medium', 'low'];
    expect(s.levels).toEqual(s.levels.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    if (s.level !== 'low') expect(s.pace()).toBeGreaterThan(24);
    expect(note().level).toBe(s.level);
    const later = start({ ...weak, day: 4 });
    expect(later.searching).toBe(true);
    later.open();
    expect(note().level).toBe('low');
    expect(note().ms).toBeGreaterThan(0);
  });

  it('is helped after a minute although the street never stands', () => {
    guessed('high');
    const s = start({ speed: 0.25, window: FULL_HD, street: Infinity }).open().run(55);
    expect([s.level, s.quality.scale]).toEqual(['high', 1]);
    expect(s.run(60).level).toBe('low');
  });

  it('is not judged while the game rests, and a tab that was hidden for an hour is no hour of play', () => {
    guessed('high');
    const weak: Machine = { speed: 0.25, window: FULL_HD }, s = start(weak).open();
    s.rests = true;
    expect([s.run(90).level, s.quality.scale]).toEqual(['high', 1]);
    s.rests = false;
    expect(s.run(60).level).toBe('low');
    guessed('high');
    const away = start({ ...weak, street: Infinity, processor: (t) => (t > 65 && t < 3600 ? 3600e3 : 5) }).open().run(3600);
    expect([away.run(20).level, away.quality.scale]).toEqual(['high', 1]);
  });
});

describe('a search that does not come to its end', () => {
  const weak: Machine = { speed: 0.25, window: FULL_HD, shaders: 2 };
  /** Until the poorer preset is weighed: `high` was far too much. */
  const half = (): SimulatedStart => start(weak).run(60, () => shelf.has(KEY) && note().level === 'low');

  it('is made again when the page was closed, not when it has crashed', () => {
    const s = half();
    expect(note()).toMatchObject({ level: 'low', ms: 0 });
    // Crashed: no try with what was already too much, and nothing hard for two hours.
    expect([start({ ...weak, day: HOUR }).level, start({ ...weak, day: HOUR }).searching]).toEqual(['low', false]);
    expect(start({ ...weak, day: 3 * HOUR }).searching).toBe(true);
    s.quality.leave();
    expect(start({ ...weak, day: 0.001 }).searching).toBe(true);
  });

  it('opens the loading screen at once when the card is lost, and leaves it in peace for three days', () => {
    const s = half(), { seconds } = s;
    s.lose();
    s.open();
    expect(s.searching).toBe(false);
    expect(s.opened - seconds).toBeLessThan(2);
    // The button "Reload" closes the page as well.
    s.quality.leave();
    expect(note()).toMatchObject({ level: 'low', ms: 0 });
    expect(left(s)).toBeCloseTo(3, 1);
  });

  it('plays with the preset that is known to fit when a richer one was only being tried', () => {
    const strong: Machine = { speed: 4, window: FULL_HD, shaders: { high: 100, ultra: 200 } }, s = start(strong).open();
    expect(s.opened).toBeCloseTo(240, 0);
    s.run(5);
    expect(s.levels).toEqual(['high', 'ultra', 'high']);
    expect(s.quality.level).toBe('high');
    const next = start({ ...strong, shaders: 5, day: 0.01 }).open();
    expect([next.level, note().level]).toEqual(['ultra', 'ultra']);
  });

  it('gives the usual pixels back when the cover goes while another size is weighed', () => {
    const s = start(mac);
    s.run(60, () => s.scale < 1);
    expect([s.searching, s.scale]).toEqual([true, 0.9]);
    s.covered = false;
    s.run(0.2);
    expect([s.searching, s.level, s.scale]).toEqual([false, 'medium', 1]);
  });

  it('is doubted after three days when the clock of the card has said nothing', () => {
    const s = start({ ...mac, told: () => 0 }).open();
    expect(note()).toMatchObject({ level: 'high', ms: 0 });
    expect(left(s)).toBeCloseTo(3, 1);
    shelf.clear();
    const none = start({ ...mac, clock: false }).open();
    expect(left(none)).toBeCloseTo(30, 1);
  });
});

describe('the loading screen of a first start', () => {
  it('a processor that is busy for some seconds does not cost a preset', () => {
    const s = start({ speed: 2.5, window: FULL_HD, processor: (t) => (t > 0.6 && t < 3.6 ? 500 : 5) }).open();
    expect([s.levels, note().level]).toEqual([['high', 'ultra'], 'ultra']);
    // Not even when it stays so: the clock of the card tells enough.
    const always = start({ speed: 2.5, window: FULL_HD, day: 40, processor: (t) => (t > 0.6 ? 500 : 5) }).open();
    expect(note()).toMatchObject({ level: 'ultra' });
    expect(always.opened).toBeLessThan(30);
  });

  it.each([5, 95, 200])('waits for a street that stands after %d s, and opens soon after', (street) => {
    const s = start({ ...mac, shaders: 3, street }).open();
    expect(note()).toMatchObject({ level: 'medium', scale: 0.9 });
    expect(s.opened - street).toBeLessThan(8);
  });
});

describe('another frame rate in play', () => {
  it('from 60 to 30 begins a search and finds the richer preset', () => {
    const s = start({ speed: 1.5, window: FULL_HD, wish: 60 }).open().run(10);
    expect(s.level).toBe('low');
    s.wishes(30);
    expect([s.searching, s.covered]).toEqual([true, true]);
    s.run(30);
    expect([s.level, s.covered, note(30).level, note(60).level]).toEqual(['medium', false, 'medium', 'low']);
  });

  it('weighs the usual pixels and not those the governor has made of them', () => {
    const s = start({ ...mac, wish: 40 }).open().run(5);
    expect([s.level, s.quality.scale]).toEqual(['low', 1.3]);
    s.wishes(30);
    s.run(30);
    expect(note(30)).toMatchObject({ level: 'medium', scale: 0.9 });
  });

  it('goes back to what fits when the shaders of the richer one take too long', () => {
    const s = start({ speed: 1.5, window: FULL_HD, wish: 60, shaders: { medium: 30 } }, 'low').open().run(5);
    s.wishes(30);
    s.run(40);
    expect(s.levels).toEqual(['low', 'medium', 'low']);
    expect([s.covered, s.searching]).toEqual([false, false]);
    expect(left(s, 30)).toBeLessThanOrEqual(0);
  });

  it('chosen twice under one cover: the first search is broken off and made when it is wanted', () => {
    const s = start({ speed: 1.5, window: FULL_HD }).open().run(5);
    s.wishes(40);
    s.run(0.3);
    s.wishes(60);
    s.run(20);
    expect(note(60).ms).toBeGreaterThan(0);
    s.wishes(40);
    expect(s.searching).toBe(true);
  });
});
