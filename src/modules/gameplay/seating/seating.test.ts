import type { ItemDef } from '@contracts';
import type { SpotPlace, WorldSpot } from '@contracts/ext/spots.ts';
import { groundIndex, HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { describe, expect, it } from 'vitest';
import { EDGE_KINDS, EDGE_STRIDE, edgeSeats } from './edges.ts';
import { chooseExit, findRim } from './exits.ts';
import { seatMenu } from './menu.ts';
import { inSeatFrame, offerOf, offerPriority, reachable, tableOf } from './offers.ts';
import { Approach, SEAT_HEIGHT, type BodyPlace } from './path.ts';
import { naps } from './sleep.ts';

const seat = (over: Partial<WorldSpot> = {}): WorldSpot => ({ kind: 'seat', position: [0, 0.45, 0], yaw: 0, ...over });
const at = (x: number, z: number, yaw = 0, y = 0.45): SpotPlace => ({ x, y, z, yaw });

describe('offers', () => {
  it('knows seats from other spots and finds the shop of a table', () => {
    expect(offerOf(seat())?.prompt.tr).toBe('Otur');
    expect(offerOf(seat({ kind: 'bin' }))).toBeNull();
    expect(tableOf(seat({ tags: ['bench', 'park'] }))).toBeNull();
    for (const tags of [['transit', 'rail'], ['transit', 'metro'], ['bench', 'transit-stop'], ['seat', 'park']]) expect(offerOf(seat({ tags }))?.prompt.tr).toBe('Otur');
    expect(tableOf(seat({ tags: ['cafe', 'seat', 'historic'] }))).toBe('cafe');
    expect(tableOf(seat({ tags: ['chair', 'cafe', 'cinaralti'] }))).toBe('cinaralti');
    expect(tableOf(seat({ tags: ['stool', 'tea-house'] }))).toBe('tea-house');
    expect(tableOf(seat({ pose: 'sit-tea' }))).toBe('cafe');
    // Right at the table the chair is meant, from further away the door of the café; a bench never comes before a door.
    expect([offerPriority(seat({ tags: ['chair', 'cafe'] }), 0.9), offerPriority(seat({ tags: ['chair', 'cafe'] }), 1.3), offerPriority(seat({ tags: ['bench'] }), 0.5)]).toEqual([0, -1, -1]);
    expect(tableOf(seat({ tags: ['interior', 'tea-house'] }))).toBe('tea-house');
    expect(tableOf(seat({ tags: ['interior', 'home-balat'] }))).toBeNull();
  });

  it('does not let anybody climb over a backrest', () => {
    expect(reachable(seat(), at(0, 0), 0, -1)).toBe(true);
    expect(reachable(seat(), at(0, 0), 0, 1)).toBe(false);
    expect(reachable(seat({ tags: ['stool'] }), at(0, 0), 0, 1)).toBe(true);
    expect(inSeatFrame(at(5, 5, Math.PI / 2), 4, 5).front).toBeCloseTo(1);
  });
});

describe('approach', () => {
  const walk = (from: BodyPlace, place: SpotPlace, direct = false): BodyPlace[] => {
    const way = new Approach(from, place, { drop: SEAT_HEIGHT, direct }), track: BodyPlace[] = [];
    for (let t = 0; t < way.seconds + 0.1; t += 1 / 60) {
      const body = { x: 0, y: 0, z: 0, yaw: 0 };
      way.at(t, place, body);
      track.push(body);
    }
    return track;
  };

  it('ends on the seat, with the feet on the floor, looking its way, without jumps', () => {
    for (const [x, z, yaw] of [[0.5, -1.2, 2], [-1, 0.2, 0], [0.9, 0.6, -2]] as const) {
      const track = walk({ x, y: 0, z, yaw }, at(0, 0)), end = track.at(-1)!;
      expect(end.x).toBeCloseTo(0);
      expect(end.z).toBeCloseTo(0);
      expect(end.y).toBeCloseTo(0);
      expect(Math.cos(end.yaw)).toBeCloseTo(1);
      for (let i = 1; i < track.length; i++) expect(Math.hypot(track[i]!.x - track[i - 1]!.x, track[i]!.z - track[i - 1]!.z)).toBeLessThan(0.07);
    }
  });

  it('walks round the bench, not through it', () => {
    for (const p of walk({ x: 1, y: 0, z: 0.8, yaw: 0 }, at(0, 0))) expect(p.z < 0.1 || Math.abs(p.x) > 0.7).toBe(true);
  });

  it('stays on the deck of a moving ferry', () => {
    const start = at(100, 0, 0.3, 2.45), way = new Approach({ x: 100.5, y: 2, z: -1, yaw: 0 }, start, { drop: SEAT_HEIGHT, direct: false });
    const body = { x: 0, y: 0, z: 0, yaw: 0 };
    expect(way.at(9, at(150, 20, 1.2, 2.6), body)).toBe('there');
    expect(body.x).toBeCloseTo(150);
    expect(body.y).toBeCloseTo(2.15);
    expect(body.yaw).toBeCloseTo(1.2);
  });

  it('lets the legs hang over the rim', () => {
    const track = walk({ x: 0, y: 1.2, z: 1, yaw: 0 }, at(0, 0, 0, 1.2), true);
    expect(track.at(-1)!.y).toBeCloseTo(1.2 - SEAT_HEIGHT);
    expect(track[10]!.y).toBeCloseTo(1.2);
  });
});

describe('exits', () => {
  const from = { x: 9, y: 0, z: 9 }, still = { x: 0, z: 0 };

  it('stands up forward, or past the table when there is one', () => {
    expect(chooseExit(at(0, 0), still, from, () => 0).z).toBeCloseTo(-0.55);
    const table = (x: number, z: number): number | null => (z < -0.2 && Math.abs(x) < 0.7 ? null : 0);
    const exit = chooseExit(at(0, 0), { x: 0, z: -1 }, from, table);
    expect(Math.abs(exit.x)).toBeGreaterThanOrEqual(0.7);
  });

  it('goes where the player pushes', () => {
    expect(chooseExit(at(0, 0), { x: 1, z: 0 }, from, () => 0).x).toBeGreaterThan(0.7);
    expect(chooseExit(at(0, 0), { x: 0, z: 1 }, from, () => 0).z).toBeGreaterThan(0.6);
  });

  it('returns to where the player came from when everything is full', () => {
    expect(chooseExit(at(0, 0), still, from, () => null)).toBe(from);
  });

  it('finds the rim of the quay', () => {
    const rim = findRim(at(0, 0, 0, 1.2), (_, z) => (z > -0.7 ? 1.2 : -3))!;
    expect(rim.z).toBeGreaterThan(-0.7);
    expect(rim.z).toBeLessThan(-0.45);
    expect(findRim(at(0, 0), () => 0)).toBeNull();
    // A bank that slopes into the water: sit where the slope begins, not with the legs in the sea.
    const bank = findRim(at(0, 0, 0, 1.2), (_, z) => Math.min(1.2, 1.2 + (z + 0.2) * 1.2), 1.6)!;
    expect(bank.y).toBeGreaterThan(0.9);
  });
});

describe('table', () => {
  const item = (id: string, kind: ItemDef['kind'], hunger: number): ItemDef => ({ id, name: { tr: id, en: id }, icon: id, kind, price: 10, effect: { hunger } });
  const base = { bag: [], table: null, drinks: [{ item: item('Çay', 'drink', 0), price: 30 }], money: 100, watching: false };

  it('offers only the view on an empty bench', () => {
    expect(seatMenu(base).map((e) => e.text.tr)).toEqual(['Manzarayı seyret']);
  });

  it('orders first, then the most filling food, at most six in all', () => {
    const bag = [item('Sakız', 'food', 0), item('Simit', 'food', -0.2), item('Ayran', 'drink', -0.06), item('Kâğıt', 'trash', 0), item('Elma', 'food', -0.1)].map((i) => ({ item: i, count: 2 }));
    const entries = seatMenu({ ...base, bag, table: 'cafe', money: 10 });
    expect(entries.map((e) => e.text.tr)).toEqual(['Çay söyle (30 ₺)', 'Simit ye (2)', 'Elma ye (2)', 'Ayran iç (2)', 'Manzarayı seyret']);
    expect(entries[0]!.disabled).toBe(true);
  });
});

it('offers sensible hours of sleep at any time', () => {
  for (let now = 0; now < 24; now += 0.25) {
    const list = naps(now);
    expect(list.length).toBeGreaterThanOrEqual(2);
    for (const { hours } of list) expect(hours).toBeGreaterThan(0);
  }
  expect(naps(23).some((n) => n.hours === 9)).toBe(true);
});

it('reads quays, stairs and low walls from the map', () => {
  const ground = new Uint8Array(TILE_SIZE ** 2).fill(groundIndex('plaza')), heights = new Float32Array(HEIGHT_ROW ** 2).fill(1.2);
  // Sea in the south, stairs that climb to the north-west corner.
  for (let j = 400; j < TILE_SIZE; j++) ground.fill(groundIndex('sea'), j * TILE_SIZE, (j + 1) * TILE_SIZE);
  for (let j = 100; j < 120; j++) ground.fill(groundIndex('steps'), j * TILE_SIZE + 100, j * TILE_SIZE + 120);
  for (let j = 0; j < HEIGHT_ROW; j++) for (let i = 0; i < HEIGHT_ROW; i++) heights[j * HEIGHT_ROW + i] = j < 40 ? 1.2 + (40 - j) * 1.5 : 1.2;
  const barriers = { count: 2, start: new Uint32Array([0, 2, 4]), xz: new Float32Array([200, 300, 226, 300, 200, 350, 226, 350]), kind: new Uint8Array([0, 0]), height: new Float32Array([0.5, 2.4]) };
  const t = performance.now(), seats = edgeSeats({ ground, heights, barriers });
  console.log(`edge seats of a tile: ${(performance.now() - t).toFixed(1)} ms`);
  const count = [0, 0, 0, 0];
  for (let i = 0; i < seats.length; i += EDGE_STRIDE) {
    const [x, y, z, yaw, kind] = seats.subarray(i, i + EDGE_STRIDE) as unknown as [number, number, number, number, number];
    count[kind]!++;
    // Everybody looks south here: to the sea and down the stairs.
    if (kind < 2) expect(Math.cos(yaw)).toBeCloseTo(-1, 1);
    if (kind === 0) expect(z).toBeCloseTo(399);
    if (kind === 2) expect([y, z]).toEqual([expect.closeTo(1.7), 300]);
    expect(x).toBeGreaterThan(2);
  }
  expect(count[0]).toBeGreaterThan(150);
  expect(count[1]).toBe(25);
  expect(count[2]).toBe(10);
  expect(count[EDGE_KINDS.indexOf('rail')]).toBe(0);
});
