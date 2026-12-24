import { describe, expect, it } from 'vitest';
import type { CharacterLook, ItemDef, SurfaceType, Vehicle } from '@contracts';
import { PROPS } from '@kit/props/index.ts';
import { SHOP_TYPES } from './catalogue.ts';
import { dress } from './desks/wear.ts';
import { berth } from './desks/dealer.ts';
import { payInterest } from './desks/money.ts';
import { Haggle, roundPrice } from './haggle.ts';
import { clock, isOpen } from './hours.ts';
import { Names, ownerOf } from './naming.ts';
import { CUSTOMER, stallPlace, standsAt, type Ground } from './street/placement.ts';
import { burn, tankOf } from './tank.ts';

const packs = import.meta.glob<ItemDef[]>('/src/content/items/*/index.ts', { eager: true, import: 'default' });
const types = [...SHOP_TYPES.values()], items = new Map([...Object.values(packs).flat(), ...types.flatMap((t) => t.goods ?? [])].map((i) => [i.id, i]));
const world = import.meta.glob<{ poiTypes: string[] }>('/public/worlds/istanbul/index.json', { eager: true, import: 'default' });
/** Chains, banks and labels of the real city. */
const REAL = /simit sarayı|simit dünyası|mado|hafız mustafa|güllüoğlu|koska|kahve dünyası|starbucks|köfteci (yusuf|ramiz)|\bbim\b|a101|\bşok\b|migros|carrefour|waikiki|koton|\bmavi$|defacto|boyner|vakko|beymen|teknosa|vatan bilgisayar|media ?markt|d&r|penguen|sultanahmet köfte|karadeniz döner|komagene|domino|burger king|tavuk dünyası|petrol ofisi|\bopet\b|shell|\bbp\b|total|aytemiz|ziraat|garanti bank|akbank|iş bank|halkbank|vakıf|yapı kredi|hilton|dedeman|divan|pelit|özsüt|bolulu|hacı bekir|namlı|mandabatmaz|bozacısı|şampiyon|midyeci ahmet|altınbaş|atasay|\bflo\b|derimod|\binci$|gratis|watsons|rossmann|kiğılı|sarar|ipekyol|remzi kitabevi|inkılap|moil|lukoil|alpet|flormar|english home|karaca$|denizbank|şekerbank/iu;

describe('the kinds of shop', () => {
  it('cover street, food, trade and services', () => {
    expect(types.length).toBeGreaterThanOrEqual(34);
    for (const t of types) expect(t.poiTypes.length + (t.stall ? 1 : 0), t.id).toBeGreaterThan(0);
  });

  it('sell only things that exist, at prices near those of the item', () => {
    for (const t of types) for (const { item, price } of t.stock) {
      const def = items.get(item);
      expect(def, `${t.id}: ${item}`).toBeDefined();
      expect(price, `${t.id}: ${item}`).toBeGreaterThan(0);
      expect(price / def!.price, `${t.id}: ${item}`).toBeGreaterThan(0.6);
      expect(price / def!.price, `${t.id}: ${item}`).toBeLessThan(1.8);
    }
    for (const t of types) for (const w of t.wear ?? []) expect(w.price).toBeGreaterThanOrEqual(0);
    for (const t of types) for (const g of t.goods ?? []) expect(t.drawings?.[g.id], `${g.id} has no drawing`).toBeDefined();
  });

  it('have 25 to 60 different invented names and words in two languages', () => {
    for (const t of types) {
      expect(new Set(t.names).size, t.id).toBe(t.names.length);
      expect(t.names.length, t.id).toBeGreaterThanOrEqual(25);
      expect(t.names.length, t.id).toBeLessThanOrEqual(60);
      for (const n of t.names) expect(n, `${t.id}: ${n}`).not.toMatch(REAL);
      for (const l of [t.name, t.greeting, ...(t.greetings ?? []), ...(t.thanks ?? [])]) expect(Math.min(l.tr.length, l.en.length)).toBeGreaterThan(2);
      expect(1 + (t.greetings?.length ?? 0), t.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('use props and rooms that exist', () => {
    const rooms = Object.keys(import.meta.glob('/src/content/interiors/*/index.ts')).map((p) => p.split('/').at(-2));
    for (const t of types) {
      for (const p of t.stall?.props ?? []) expect(PROPS[p], `${t.id}: ${p}`).toBeDefined();
      if (t.interior) expect(rooms, t.id).toContain(t.interior);
    }
  });

  it.runIf(Object.keys(world).length)('cover the places of the map a player expects', () => {
    const known = new Names(SHOP_TYPES).places, all = Object.values(world)[0]!.poiTypes;
    const open = all.filter((p) => /^shop\.|^amenity\.(cafe|restaurant|fast_food|bar|pub|bank|atm|fuel|pharmacy|ice_cream|food_court)$|^tourism\.(hotel|hostel|guest_house|motel)$/.test(p) && !known.has(p));
    if (process.env.OWI_LIST) console.log(`not covered: ${open.join(' ')}`);
    expect(open.filter((p) => !p.startsWith('shop.'))).toEqual([]);
    for (const p of ['shop.bakery', 'shop.supermarket', 'shop.clothes', 'shop.car', 'shop.books', 'shop.jewelry']) expect(known.has(p)).toBe(true);
  });
});

describe('names', () => {
  const names = new Names(SHOP_TYPES), id = (tile: number, n: number): number => tile * 65536 + n;

  it('are the same in every session', () => {
    const other = new Names(new Map([...SHOP_TYPES].reverse()));
    for (let n = 0; n < 300; n++) for (const type of ['amenity.restaurant', 'amenity.cafe', 'shop.bakery']) expect(other.identify({ id: id(525_000, n), type })).toEqual(names.identify({ id: id(525_000, n), type }));
    expect(names.identify({ id: 5, type: 'highway.bus_stop' })).toBeNull();
    expect(names.invent('simit-cart', 'a/b')).toEqual(names.invent('simit-cart', 'a/b'));
  });

  it('do not repeat next door', () => {
    for (let tile = 1; tile < 40; tile++) for (let n = 0; n < 200; n++) expect(names.identify({ id: id(tile, n), type: 'shop.bakery' })!.name).not.toBe(names.identify({ id: id(tile, n + 1), type: 'shop.bakery' })!.name);
  });

  it('spread restaurants over all kinds that serve food', () => {
    const count = new Map<string, number>();
    for (let n = 0; n < 4000; n++) {
      const t = names.identify({ id: id(77, n), type: 'amenity.restaurant' })!.type;
      count.set(t, (count.get(t) ?? 0) + 1);
    }
    expect(count.size).toBe(5);
    expect(count.get('eatery')! / 4000).toBeCloseTo(0.3, 1);
  });

  it('agree with the owner', () => {
    expect(ownerOf('Kebapçı Memet Usta', true, 0.4)).toBe('Memet Usta');
    expect(ownerOf('Kasap Ekrem', true, 0.4)).toBe('Ekrem Usta');
    expect(ownerOf('Kuaför Nermin', true, 0.4)).toBe('Nermin Hanım');
    expect(ownerOf('Üçüncü Dalga', false, 0.1)).toMatch(/ (Bey|Hanım)$/);
    if (process.env.OWI_LIST) console.log(types.flatMap((t) => t.names.map((n) => [n, ownerOf(n, t.craft ?? false, 0.5)])).filter(([n, o]) => n!.includes(o!.split(' ')[0]!)).map((x) => x.join('=')).join('; '));
  });
});

describe('opening hours', () => {
  it('cross midnight', () => {
    const bar = { opens: 16, closes: 3 };
    expect([15.9, 16, 23.9, 0, 2.9, 3].map((h) => isOpen(bar, h))).toEqual([false, true, true, true, true, false]);
    expect([0, 12, 23.99].every((h) => isOpen({ opens: 0, closes: 24 }, h))).toBe(true);
    expect([22, 24, 6].map((h) => isOpen({ opens: 9, closes: 0 }, h))).toEqual([true, false, false]);
    expect(clock(8.5)).toBe('08:30');
    expect(clock(24)).toBe('00:00');
  });
});

describe('haggling', () => {
  const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) & 0xffffff) / 0x1000000;

  it('never costs more than the tag and never less than the seller can bear', () => {
    let saved = 0, deals = 0;
    for (let seed = 1; seed < 300; seed++) {
      const h = new Haggle(18_500, 0.45, rng(seed));
      h.tea();
      for (let bid = 0.55; h.result === 'open'; bid += 0.06) h.offer(18_500 * bid);
      expect(h.ask).toBeLessThanOrEqual(18_500);
      expect(h.ask).toBeGreaterThanOrEqual(18_500 * 0.54);
      if (h.result === 'deal') deals++;
      saved += 18_500 - h.ask;
    }
    expect(deals).toBeGreaterThan(150);
    expect(saved / 299 / 18_500).toBeGreaterThan(0.12);
  });

  it('punishes silly offers', () => {
    const h = new Haggle(1000, 0.4, rng(7));
    let last = '';
    for (let i = 0; i < 5; i++) last = h.offer(100);
    expect(last).toBe('angry');
    expect([h.result, h.ask]).toEqual(['lost', 1000]);
    expect(roundPrice(12_345)).toBe(12_500);
  });
});

describe('the pavement', () => {
  /** A street along x: house for z < 0, pavement to z = 5, road beyond. */
  const ground: Ground = {
    isInsideBuilding: (_, z) => z < 0, isWater: () => false, surfaceType: (_, z): SurfaceType => (z < 5 ? 'concrete' : 'asphalt'), surfaceHeight: () => 3, roadside: (_, z) => 5 - z,
  };

  it('takes stalls that face the crowd and leaves road and walls alone', () => {
    const p = stallPlace(ground, 0, 2, 0.3, 0.95, () => true)!;
    expect(p.y).toBe(3);
    expect(p.z).toBeGreaterThan(0.9);
    expect(p.z).toBeLessThan(3.9);
    expect(Math.sign(-Math.sin(p.yaw) * (0 - p.x))).toBe(1);
    expect(standsAt(ground, 0, 6, 0.5)).toBeNull();
    expect(standsAt({ ...ground, surfaceHeight: (x) => x * 0.2 }, 0, 2, 0.8)).toBeNull();
  });

  it('keeps the place of its own customer free of others', () => {
    const first = stallPlace(ground, 0, 2, 0.3, 0.95, () => true)!;
    const spot = (p: { x: number; z: number; yaw: number }) => [p.x - Math.sin(p.yaw) * CUSTOMER, p.z - Math.cos(p.yaw) * CUSTOMER] as const;
    const [cx, cz] = spot(first), free = (x: number, z: number) => Math.hypot(x - cx, z - cz) > 1.55;
    const next = stallPlace(ground, 0, 2, 0.3, 0.95, free)!;
    expect(free(...spot(next))).toBe(true);
  });

  it('finds the water for a boat', () => {
    const at = berth({ isWater: (x) => x > 60, waterDepth: (x) => (x > 60 ? (x - 60) * 0.2 : 0) }, [0, 0, 0])!;
    expect(at.position[0]).toBeGreaterThan(67);
  });
});

describe('services', () => {
  const look: CharacterLook = { sex: 'male', age: 'adult', height: 1.8, build: 0.4, skin: '#c99', hair: { style: 'short', color: '#111111' }, top: { style: 'shirt', color: '#ffffff' }, bottom: { style: 'jeans', color: '#224466' }, shoes: { color: '#222222' } };

  it('change only what was bought', () => {
    const [clothes, barber] = [SHOP_TYPES.get('clothes')!, SHOP_TYPES.get('barber')!];
    const coat = dress(look, clothes.wear!.find((w) => w.id === 'coat')!, '#123456');
    expect(coat.top).toEqual({ style: 'coat', color: '#123456' });
    expect([coat.bottom, coat.hair]).toEqual([look.bottom, look.hair]);
    expect(dress(look, barber.wear!.find((w) => w.id === 'moustache')!, null).beard).toBe('moustache');
    expect(dress(look, clothes.wear!.find((w) => w.id === 'beanie')!, '#aa0000').hat).toEqual({ style: 'beanie', color: '#aa0000' });
    expect(look.top.style).toBe('shirt');
  });

  it('empty the tank with the way and leave electric cars alone', () => {
    const car = (engine: string): Vehicle => ({ id: 4, def: { kind: 'car', sound: { engine }, dimensions: { length: 4.5 } } }) as unknown as Vehicle, v = car('i4'), tank = tankOf(v)!;
    const before = tank.litres;
    burn(tank, 20, 4.5, 500);
    expect(before - tank.litres).toBeCloseTo(2.8, 1);
    expect(tankOf(v)).toBe(tank);
    expect(tankOf(car('electric'))).toBeNull();
  });

  it('pay interest by the day', () => {
    const s = { amount: 100_000, day: 3 };
    expect(payInterest(s, 13)).toBeCloseTo(1045, -1);
    expect([payInterest(s, 13), s.day]).toEqual([0, 13]);
  });
});
