import { describe, expect, it } from 'vitest';
import type { CharacterArchetype, GroundId, TileData } from '@contracts';
import { SeededRng } from '@core';
import { groundIndex, MARK_KINDS, TILE_SIZE as N } from '@kit/world/index.ts';
import { Party } from './body/party.ts';
import { Person } from './body/person.ts';
import { Puppet } from './dev/city.ts';
import { draw } from './life/cast.ts';
import { at, isMatchDay, peopleIn, share, thinning, type PlaceInfo } from './life/density.ts';
import { CELL, COUNT, COUNTS, isRoad, kindOf, roomOf } from './nav/cells.ts';
import { FootMap } from './nav/foot-map.ts';
import { ledgeNear } from './nav/ledge.ts';
import { paintFootGrid } from './nav/paint.ts';
import { PathFinder } from './nav/path.ts';
import { LineBook } from './talk/line-book.ts';
import { remarksOn } from './talk/looks.ts';

const NO_LINES = { count: 0, start: new Uint32Array(1), xz: new Float32Array(0) };

/** A tile from a drawing function; a zebra crosses the road at x = 100. */
function tile(ground: (x: number, z: number) => GroundId, more: Partial<TileData> = {}): TileData {
  const cells = new Uint8Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) cells[z * N + x] = groundIndex(ground(x, z));
  return { key: '0_0', tx: 0, tz: 0, x: 0, z: 0, ground: cells, decks: [], barriers: { ...NO_LINES, kind: new Uint8Array(0), height: new Float32Array(0) }, trees: { count: 0, xz: new Float32Array(0), kind: new Uint8Array(0), height: new Float32Array(0) },
    marks: { count: 1, start: Uint32Array.of(0, 2), xz: Float32Array.of(100, 49, 100, 61), kind: Uint8Array.of(MARK_KINDS.indexOf('zebra')), width: Float32Array.of(4) }, ...more } as unknown as TileData;
}
/** Houses north and south, pavements of 3 m, a road of 10 m between z = 50 and 60; west of x = 20 a lane without pavement. */
const street = tile((x, z) => (z < 47 || z >= 63 ? 'building' : x < 20 ? 'road' : z < 50 || z >= 60 ? 'sidewalk' : 'road'));
const mapOf = (t: TileData): FootMap => {
  const map = new FootMap();
  map.add(0, 0, paintFootGrid(t, []));
  return map;
};

describe('ground', () => {
  const map = mapOf(street);
  it('knows walls, pavements, roads, zebras and lanes without a pavement', () => {
    expect(map.free(200, 30)).toBe(false);
    expect(kindOf(map.cell(200, 48))).toBe(CELL.pave);
    expect(kindOf(map.cell(200, 55))).toBe(CELL.road);
    expect(kindOf(map.cell(100, 55))).toBe(CELL.zebra);
    expect(kindOf(map.cell(5, 47.5))).toBe(CELL.edge);
    expect(kindOf(map.cell(5, 55))).toBe(CELL.road);
    expect(map.free(-5, 48)).toBe(false);
  });

  it('puts people on the pavement of a bridge, never on its lanes, never on a motorway', () => {
    const deck = { kind: 'bridge', osm: 1, ground: 0, thickness: 1, positions: Float32Array.of(0, 5, 90, 300, 5, 90, 300, 5, 110, 0, 5, 110), indices: Uint32Array.of(0, 1, 2, 0, 2, 3), parapets: new Uint32Array(0), piers: new Float32Array(0) };
    const sea = tile(() => 'sea', { decks: [deck] as unknown as TileData['decks'] }), way = { xz: Float32Array.of(0, 100, 300, 100), width: 12 };
    const cells = paintFootGrid(sea, [{ ...way, use: 'road' }]), c = (x: number, z: number): number => kindOf(cells.cells[z * N + x]!);
    expect([c(150, 92), c(150, 100), c(150, 108), c(150, 85)]).toEqual([CELL.pave, CELL.road, CELL.pave, CELL.blocked]);
    expect(cells.waterside.length).toBeGreaterThan(100);
    expect(cells.squares[(1 * 8 + 1) * COUNTS + COUNT.water]).toBeGreaterThan(30);
    expect(paintFootGrid(sea, [{ ...way, use: 'none' }]).cells.every((v) => v === 0)).toBe(true);
  });
});

describe('landmarks on the ground', () => {
  // 20 x 20 m in the houses north of the street: a court with a wall around it, a gate to the pavement at x = 210.
  const cells = Uint8Array.from({ length: 400 }, (_, i) => {
    const x = i % 20, z = Math.floor(i / 20);
    return (x === 0 || z === 0 || x === 19 || z === 19) && !(z === 19 && Math.abs(x - 10) < 2) ? 1 : 2;
  });
  const patches = new Map([['court', { x: 200, z: 28, columns: 20, rows: 20, cells }]]);

  it('opens courts, closes walls, narrows the room beside them and forgets again', () => {
    const map = mapOf(street), before = map.cell(203, 48);
    map.floors = { patches, height: () => -Infinity, blocked: () => false };
    map.relay(200, 28, 220, 48);
    expect(kindOf(map.cell(210, 35))).toBe(CELL.plaza);
    expect(map.free(200, 35)).toBe(false);
    expect(roomOf(map.cell(202, 35))).toBeLessThan(roomOf(map.cell(210, 35)));
    expect(new PathFinder(map).find(180, 48.5, 210, 33, 6)).not.toBeNull();
    patches.clear();
    map.relay(200, 28, 220, 48);
    expect(map.free(210, 35)).toBe(false);
    expect(map.cell(203, 48)).toBe(before);
  });

  it('finds a step to sit on, looking down', () => {
    const stairs = (_: number, z: number): number => 0.16 * Math.max(0, Math.min(10, Math.floor(z / 0.32))), seat = ledgeNear(stairs, 0, 2, 0)!;
    expect(seat.top - seat.foot).toBeGreaterThan(0.24);
    // Down is north, yaw 0.
    expect(Math.cos(seat.yaw)).toBeGreaterThan(0.7);
    expect(ledgeNear(() => 3, 0, 0, 0)).toBeNull();
  });
});

describe('ways', () => {
  const map = mapOf(street), finder = new PathFinder(map);
  const samples = (ax: number, az: number, steps: ReadonlyArray<{ x: number; z: number }>): number[] => {
    const out: number[] = [];
    for (const s of steps) {
      for (let t = 0; t <= 1; t += 0.02) out.push(map.cell(ax + (s.x - ax) * t, az + (s.z - az) * t));
      [ax, az] = [s.x, s.z];
    }
    return out;
  };

  it('stay on the pavement and never touch a wall', () => {
    const way = finder.find(150.5, 48.5, 220.5, 48.5)!, cells = samples(150.5, 48.5, way);
    expect(way.at(-1)).toMatchObject({ x: 220.5, z: 48.5, cross: false });
    expect(cells.every((c) => (c & 7) !== CELL.blocked && !isRoad(c))).toBe(true);
  });

  it('take the zebra when it is near, and stop at the kerb before it', () => {
    const way = finder.find(112.5, 48.5, 112.5, 61.5, 14)!, k = way.findIndex((s) => s.cross);
    expect(k).toBeGreaterThan(0);
    expect(isRoad(map.cell(way[k - 1]!.x, way[k - 1]!.z))).toBe(false);
    expect(samples(112.5, 48.5, way).some((c) => kindOf(c) === CELL.zebra)).toBe(true);
    expect(samples(112.5, 48.5, way).filter((c) => kindOf(c) === CELL.road).length).toBeLessThan(3);
  });

  it('jaywalk when the zebra is far and nobody minds', () => {
    const way = finder.find(230.5, 48.5, 230.5, 61.5, 3)!;
    expect(way.some((s) => s.cross)).toBe(true);
    expect(Math.max(...way.map((s) => Math.abs(s.x - 230.5)))).toBeLessThan(4);
  });

  it('give up when a wall is in between', () => {
    expect(finder.find(150, 48, 150, 30)).toBeNull();
    expect(finder.find(150, 48, 400, 48)).toBeNull();
  });
});

describe('how full the streets are', () => {
  const istiklal: PlaceInfo = { pave: 200, plaza: 1300, green: 0, edge: 0, water: 0, road: 0, shops: 16, rank: 2, district: 1 };
  const lane: PlaceInfo = { pave: 500, plaza: 0, green: 200, edge: 100, water: 0, road: 700, shops: 0, rank: 0, district: 1 };
  const now = (hour: number, more = {}): Parameters<typeof peopleIn>[1] => ({ hour, weekday: 2, rain: 0, snow: 0, month: 5, ...more });

  it('makes a river of people of the main street and leaves two old men in the lane', () => {
    expect(peopleIn(istiklal, now(18))).toBeGreaterThan(60);
    expect(peopleIn(lane, now(18))).toBeLessThan(2);
    expect(peopleIn(lane, now(18))).toBeGreaterThan(0.2);
  });

  it('fills Taksim, not the empty square of a quiet quarter', () => {
    const square: PlaceInfo = { pave: 100, plaza: 3800, green: 0, edge: 0, water: 0, road: 0, shops: 1, rank: 1, district: 2.6 };
    expect(peopleIn(square, now(15))).toBeGreaterThan(80);
    expect(peopleIn({ ...square, district: 0.9 }, now(15))).toBeLessThan(25);
    expect(peopleIn(square, now(4))).toBeLessThan(15);
  });

  it('follows the day, the week and the rain', () => {
    const day = (h: number): number => peopleIn(istiklal, now(h));
    expect(day(4)).toBeLessThan(day(18) * 0.12);
    expect(day(20)).toBeGreaterThan(day(10));
    expect(day(0)).toBeGreaterThan(day(6));
    expect(peopleIn(istiklal, now(18, { rain: 0.8 }))).toBeLessThan(day(18) * 0.8);
    expect(peopleIn(istiklal, now(18, { weekday: 6 }))).toBeGreaterThan(day(18));
    expect(at([1, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5], 23)).toBeCloseTo(3, 5);
  });

  it('thins far squares first when the machine cannot take everybody', () => {
    const wish = [80, 80, 80, 80], far = [20, 60, 120, 170], k = thinning(wish, far, 120), left = wish.map((w, i) => w * share(far[i]!, k));
    expect(left.reduce((a, b) => a + b)).toBeGreaterThan(110);
    expect(left.reduce((a, b) => a + b)).toBeLessThanOrEqual(120.1);
    expect(left[0]!).toBeGreaterThan(left[3]! * 2);
    expect(thinning([10], [50], 100)).toBe(Infinity);
  });

  it('plays football about twice a week, but not in summer', () => {
    let n = 0;
    for (let d = 0; d < 70; d++) if (isMatchDay(d, d % 7, 10)) n++;
    expect(n).toBeGreaterThan(9);
    expect(n).toBeLessThan(31);
    expect(isMatchDay(6, 6, 7)).toBe(false);
  });

  it('mixes the crowd by hour: no families at night, runners only where it is green or wet', () => {
    const rng = new SeededRng(4), count = (hour: number, place: PlaceInfo, test: (g: ReturnType<typeof draw>) => boolean): number => Array.from({ length: 800 }, () => draw(rng, place, now(hour), {}, false)).filter(test).length;
    expect(count(2, istiklal, (g) => g.kind === 'family')).toBeLessThan(count(17, istiklal, (g) => g.kind === 'family') / 3);
    expect(count(7, lane, (g) => g.who[0] === 'jogger')).toBe(0);
    expect(count(7, { ...lane, water: 60 }, (g) => g.who[0] === 'jogger')).toBeGreaterThan(40);
    expect(count(8, istiklal, (g) => g.tags?.includes('hurry') === true)).toBeGreaterThan(60);
  });
});

const KIN: CharacterArchetype = { id: 'local-man', name: { tr: 'Mahalleli', en: 'Local' }, look: () => LOOK, activities: { walk: 1 }, walkSpeed: 1.3, courage: 0.4, lines: [], tags: ['local'] };
const LOOK = { sex: 'male', age: 'elder', height: 1.75, build: 0.4, skin: '#caa', hair: { style: 'short', color: '#333' }, top: { style: 'coat', color: '#333' }, bottom: { style: 'jeans', color: '#224' }, shoes: { color: '#111' } } as const;
const person = (seed = 1): Person => new Person(KIN, new Puppet({ ...LOOK }), seed, { say() {}, hurt() {}, order() {} });

describe('parties', () => {
  it('walk side by side where there is room and behind each other where there is none', () => {
    const people = [person(1), person(2), person(3)], party = new Party('friends', people), slot = { right: 0, back: 0 };
    expect(new Set(people.map((p) => p.stride)).size).toBe(1);
    party.slot(people[2]!, 5, slot);
    expect(slot.back).toBeLessThan(0.3);
    expect(Math.abs(slot.right)).toBeGreaterThan(0.5);
    party.slot(people[2]!, 0, slot);
    expect(slot.right).toBeCloseTo(0, 5);
    expect(slot.back).toBeGreaterThan(1.8);
    party.leave(people[0]!);
    expect(party.leader).toBe(people[1]);
    party.leave(people[1]!);
    expect(people[2]!.party).toBeNull();
  });
});

describe('what people say', () => {
  const when = { now: 0, hour: 12, weekday: 2, rain: 0, month: 5 };
  it('is never the same twice within an hour', () => {
    const book = new LineBook(), p = person(), heard = new Set<string>();
    for (let l = book.pick(p, 'gossip', when); l; l = book.pick(p, 'gossip', when)) {
      expect(heard.has(l.tr)).toBe(false);
      heard.add(l.tr);
    }
    expect(heard.size).toBeGreaterThan(7);
    expect(book.pick(p, 'gossip', { ...when, now: 3700 })).not.toBeNull();
    expect(book.count()).toBeGreaterThan(150);
  });

  it('fits the weather, the hour and the person; cries repeat when they must', () => {
    const book = new LineBook([{ greet: [{ tr: 'gece', en: 'n', hours: [22, 4] }, { tr: 'yağmur', en: 'r', when: 'rain' }, { tr: 'çocuk', en: 'c', who: 'child' }], scared: [{ tr: 'kaç', en: 'run' }] }]), p = person();
    expect(book.pick(p, 'greet', when)).toBeNull();
    expect(book.pick(p, 'greet', { ...when, hour: 23 })?.tr).toBe('gece');
    expect(book.pick(p, 'greet', { ...when, rain: 1 })?.tr).toBe('yağmur');
    expect(book.pick(p, 'scared', when)?.tr).toBe('kaç');
    expect(book.pick(p, 'scared', { ...when, now: 30 })?.tr).toBe('kaç');
  });

  it('has a word about a coat in August', () => {
    expect(remarksOn({ ...LOOK }, { month: 8, rain: 0, hour: 12 }).map((r) => r.en).join()).toContain('coat in this heat');
    expect(remarksOn({ ...LOOK }, { month: 1, rain: 0, hour: 12 })).toEqual([]);
  });
});
