import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameModule, Interactable, ModuleManifest, TileLayer, TilePoi, TileView, Vec3 } from '@contracts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import type { SeatOrder } from '@contracts/ext/seating.ts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import { Kernel, type ModuleSource } from '@core';
import { SHOP_TYPES } from './catalogue.ts';
import { GoodsDesk } from './desks/goods.ts';
import makeProp from './jobs/prop.ts';
import type { Icons } from './panel/icons.ts';

/** The real kernel with economy, inventory and shops on an invented street; people walk along x, houses lie at z < 0. */
const USED = ['economy', 'inventory', 'shops'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/gameplay/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/gameplay/*/index.ts');

/** A table in front of the first café and a cart, as `street-props` announces them. */
const spots: WorldSpot[] = [
  { kind: 'seat', position: [22, 0.45, 2], yaw: 0, pose: 'sit-tea', tags: ['cafe'] }, { kind: 'counter', position: [150, 0, 7], yaw: Math.PI, tags: ['chestnut-cart'] }, { kind: 'counter', position: [170, 0, 7], yaw: 0, tags: ['atm'] },
];
const items = new Map<string, Interactable>(), layers: TileLayer[] = [], walls: unknown[] = [], leave: Array<() => void> = [];
const player = { kind: 'player', id: 1, mode: 'foot', position: { x: 60, y: 0, z: 4 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, vehicle: null, health: 60, maxHealth: 100, armor: 0, hunger: 0.6, stamina: 1, heal() {}, character: { look: {}, hold() {}, play() {}, setLook() {} } };
const fakes = {
  player, environment: { timeOfDay: 14, day: 3 }, spots: { near: (x: number, z: number, r: number, kind: string) => spots.filter((s) => s.kind === kind && Math.hypot(s.position[0] - x, s.position[2] - z) < r), isFree: () => true }, physics: { addStatic: (s: unknown[]) => (walls.push(s), () => void walls.pop()) },
  interaction: { current: null, add: (i: Interactable) => (items.set(i.id, i), () => void items.delete(i.id)) },
  world: { districts: new Map(), addLayer: (l: TileLayer) => (layers.push(l), () => {}), isInsideBuilding: (_: number, z: number) => z < 0, isWater: () => false, surfaceType: () => 'concrete', surfaceHeight: () => 0 },
  models: { instantiate: () => ({ root: { position: { set() {} }, rotation: {} }, dispose() {} }), instanced: () => ({ root: {}, dispose() {} }) }, render: { scene: { add() {} }, camera: { position: player.position } },
  jobs: { run: async (_: string, input: { prop: string; seed: number; lod: 0 | 1 }) => (await makeProp(input)).output, main: (f: () => unknown) => Promise.resolve(f()) },
};

let kernel: Kernel;
const run = (seconds: number): void => {
  for (let t = 0; t < seconds; t += 1 / 20) kernel.step(1 / 20);
};

beforeAll(async () => {
  const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const manifest: ModuleManifest = { id: 'fakes', layer: 'engine', title: { tr: 'Sahte', en: 'Fake' }, summary: '', provides: Object.keys(fakes), order: 0 };
  sources.push({ manifest, load: () => Promise.resolve({ default: { init(ctx) {
    for (const [name, s] of Object.entries(fakes)) ctx.services.provide(name as 'player', s as never);
  } } }) });
  kernel = new Kernel(sources, { params: new URLSearchParams(), logLevel: 'error' });
  await kernel.boot();
  const pois = Array.from({ length: 24 }, (_, i): TilePoi => ({ id: 65536 * 9 + i, type: ['amenity.cafe', 'shop.bakery', 'amenity.ferry_terminal', 'amenity.bench'][i % 4]!, x: 20 + i * 18, z: 0.1, yaw: Math.PI, building: i % 4 === 2 ? -1 : 0 }));
  const view = { key: '0_0', level: 'near', data: { x: 0, z: 0, tx: 0, tz: 0, pois }, group: { add() {} }, signal: new AbortController().signal, onDispose: (f: () => void) => leave.push(f) } as unknown as TileView;
  await layers[0]!.build(view);
}, 60000);

afterAll(() => {
  vi.stubGlobal('cancelAnimationFrame', () => {});
  kernel.dispose();
  vi.unstubAllGlobals();
});

describe('a street', () => {
  const shops = () => kernel.context.services.get('shops'), site = (type: RegExp): ShopSite => shops().nearest(player.position, 1000, (s) => type.test(s.type))!;

  it('starts and opens a door for every shop and stall', () => {
    for (const id of USED) expect(kernel.reports.get(id)?.state, `${id}: ${kernel.reports.get(id)?.reason ?? ''}`).toBe('running');
    expect([...items.keys()].filter((k) => k.startsWith('shops/p'))).toHaveLength(12);
    expect([...items.keys()].filter((k) => k.startsWith('shops/s')).length).toBeGreaterThan(3);
  });

  it('sends a seller to the carts of others and calls him back when the cart is gone', () => {
    const carts = (): string[] => [...items.keys()].filter((k) => k.startsWith('shops/a'));
    Object.assign(player.position, { x: 140, z: 6 });
    run(3);
    expect(carts()).toEqual(['shops/a150_7']);
    expect(shops().nearest({ x: 150, y: 0, z: 7 }, 2)?.type).toBe('chestnut-corn-cart');
    spots.splice(1, 1);
    run(3);
    expect(carts()).toEqual([]);
  });

  it('says who it is and when it is open', () => {
    const bakery = site(/bakery/), door = items.get(`shops/${bakery.id}`)!, detail = (): string => (door.detail as () => { tr: string })().tr;
    expect(detail()).toContain(bakery.owner);
    fakes.environment.timeOfDay = 23.5;
    expect(detail()).toContain('kapalı, açılış 05:00');
    fakes.environment.timeOfDay = 14;
  });

  it('sends the stalls home at night, collider and all', () => {
    const cart = site(/simit-cart/), item = items.get(`shops/${cart.id}`)!;
    Object.assign(player.position, { x: cart.position[0], z: cart.position[2] + 2 });
    run(1);
    expect(item.enabled!()).toBe(true);
    const byDay = walls.length;
    expect(byDay).toBeGreaterThan(0);
    fakes.environment.timeOfDay = 3;
    run(1);
    expect(item.enabled!()).toBe(false);
    expect(walls.length).toBeLessThan(byDay);
    fakes.environment.timeOfDay = 14;
  });

  it('brings the tea to the table and takes the money then', () => {
    const { events, services } = kernel.context, economy = services.get('economy'), seat = spots[0]!, before = economy.money, served: Array<string | null> = [];
    const order = { id: 5, shop: 'cafe', item: 'tea', position: seat.position as Vec3, accept: vi.fn() } satisfies SeatOrder;
    events.on('seat:served', ({ item }) => served.push(item));
    events.emit('seat:order', { order });
    expect(order.accept).toHaveBeenCalled();
    expect(economy.money).toBe(before);
    run(15);
    expect(served).toEqual(['tea']);
    expect(before - economy.money).toBeGreaterThanOrEqual(30);
  });

  it('hands over a simit that can be eaten', () => {
    const inventory = kernel.context.services.get('inventory'), desk = new GoodsDesk(kernel.context, SHOP_TYPES.get('simit-cart')!, { item: () => '' } as unknown as Icons);
    const simit = desk.offers().find((o) => o.id === 'simit')!, had = inventory.count('simit');
    void simit.give(2, null);
    expect(simit.owned?.()).toBe(had + 2);
    const hunger = (player.hunger = 0.6);
    expect(inventory.use('simit')).toBe(true);
    run(15);
    expect(player.hunger).toBeLessThan(hunger);
    expect(inventory.count('simit')).toBe(had + 1);
  });

  it('empties a till once a day', () => {
    const bakery = site(/bakery/), economy = kernel.context.services.get('economy'), before = economy.money, amount = shops().rob(bakery);
    expect(amount).toBeGreaterThanOrEqual(600);
    expect(economy.money - before).toBe(amount);
    expect(shops().rob(bakery)).toBe(0);
  });

  it('takes everything away with the tile', () => {
    for (const f of leave) f();
    expect([...items.keys()].filter((k) => k.startsWith('shops/'))).toEqual([]);
    expect(shops().nearest(player.position, 1000)).toBeNull();
  });
});
