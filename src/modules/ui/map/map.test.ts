import { describe, expect, it } from 'vitest';
import type { RoadData } from '../../../kit/world/decode-roads.ts';
import { cluster } from './cluster.ts';
import { Discovery } from './discovery.ts';
import { closest } from './guide.ts';
import { clampToRim, levelFor, levelScale, MapView, tileMetres, tilesIn } from './projection.ts';
import { placeKind } from './place-kinds.ts';
import { RoadIndex } from './render/road-index.ts';
import { Router } from './render/route.ts';
import { shortStreet, streetLabels } from './render/streets.ts';
import { distinct, find, fold, score } from './search.ts';
import { fare } from './travel.ts';

const view = (over: Partial<MapView> = {}): MapView => Object.assign(new MapView(), { x: 100, z: -50, scale: 2, width: 800, height: 600 }, over);

describe('projection', () => {
  it('goes to the screen and back, turned or not', () => {
    for (const yaw of [0, 0.7, -2]) {
      const v = view({ yaw, anchor: 0.64 }), p = v.toScreen(321, 77, { x: 0, y: 0 }), w = v.toWorld(p.x, p.y);
      expect(w.x).toBeCloseTo(321);
      expect(w.z).toBeCloseTo(77);
    }
  });

  it('shows what lies ahead at the top', () => {
    // yaw = 90 degrees to the left: the camera looks west.
    const p = view({ yaw: Math.PI / 2 }).toScreen(0, -50, { x: 0, y: 0 });
    expect(p.x).toBeCloseTo(400);
    expect(p.y).toBeCloseTo(250);
  });

  it('keeps the point under the pointer while zooming', () => {
    const v = view(), before = v.toWorld(650, 120);
    v.zoomAt(650, 120, 0.4);
    expect(v.toWorld(650, 120).x).toBeCloseTo(before.x);
    expect(v.toWorld(650, 120).z).toBeCloseTo(before.z);
  });

  it('covers every view without holes at any scale', () => {
    const world = { x0: -18432, z0: -12288, x1: 17408, z1: 20480 };
    for (let scale = 0.16; scale < 40; scale *= 1.7) {
      const v = view({ scale, x: -3000, z: 1200 }), level = levelFor(scale), size = tileMetres(level), box = v.bounds({ x0: 0, z0: 0, x1: 0, z1: 0 }), tiles = new Set(tilesIn(box, level, world).map((t) => `${t.x}/${t.y}`));
      for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
        const x = Math.max(world.x0, Math.min(world.x1 - 1, box.x0 + ((box.x1 - box.x0 - 0.01) * i) / 10)), z = Math.max(world.z0, Math.min(world.z1 - 1, box.z0 + ((box.z1 - box.z0 - 0.01) * j) / 10));
        expect(tiles.has(`${Math.floor(x / size)}/${Math.floor(z / size)}`)).toBe(true);
      }
      expect(tiles.size).toBeLessThan(40);
      if (level < 8) expect(levelScale(level) / scale).toBeLessThan(1.35);
    }
  });

  it('moves far blips to the rim and leaves near ones alone', () => {
    const near = { x: 110, y: 70 }, far = { x: 4000, y: 70 };
    expect(clampToRim(near, 100, 80, 200, 140, 10, 4)).toBe(false);
    expect(clampToRim(far, 100, 80, 200, 140, 10, 4)).toBe(true);
    expect(far.x).toBeGreaterThan(180);
    expect(far.x).toBeLessThanOrEqual(190.1);
  });
});

describe('clusters', () => {
  const spots = [{ x: 1, z: 1, group: 'a' }, { x: 9, z: 3, group: 'a' }, { x: 5, z: 5, group: 'b' }, { x: 900, z: 1, group: 'a' }];
  it('joins what overlaps, never different groups', () => {
    const c = cluster(spots, 1, 30);
    expect(c.map((k) => k.items.length).sort()).toEqual([1, 1, 2]);
    expect(c.find((k) => k.items.length === 2)).toMatchObject({ x: 5, z: 2 });
  });
  it('separates everything close by', () => expect(cluster(spots, 0.1, 30)).toHaveLength(4));
});

describe('search', () => {
  it('ignores Turkish marks, case and abbreviations', () => {
    expect(fold('İSTİKLÂL Cad.')).toBe('istiklal cadde');
    expect(fold('Kuloğlu Sokağı')).toBe(fold('KULOGLU SK'));
    expect(fold('Şişli')).toBe(fold('sisli'));
    expect(fold('IŞIKLAR')).toBe('isiklar');
  });
  it('prefers whole names and beginnings, forgives one letter', () => {
    const s = (name: string, q: string): number => score(fold(name), fold(q));
    expect(s('Galata', 'galata')).toBeGreaterThan(s('Galata Kulesi', 'galata'));
    expect(s('Galata Kulesi', 'galata')).toBeGreaterThan(s('Yeni Galata', 'galata'));
    expect(s('Kadıköy', 'kadkoy')).toBeGreaterThan(0);
    expect(s('Beşiktaş', 'besitkas')).toBeGreaterThan(0);
    expect(s('Üsküdar', 'galata')).toBe(0);
  });
  it('takes the nearer of two equal names', () => {
    const items = [{ key: 'ataturk cadde', x: 9000, z: 0, weight: 0 }, { key: 'ataturk cadde', x: 100, z: 0, weight: 0 }];
    expect(find(items, 'Atatürk Caddesi', { x: 0, z: 0 }, 5)[0].item.x).toBe(100);
    expect(find(items, 'a', { x: 0, z: 0 }, 5)).toEqual([]);
  });
});

/** A square of four streets, the southern one is one-way to the west. Node 4 is an island. */
function town(): RoadData {
  const nodes = [0, 0, 100, 0, 100, 100, 0, 100], edges = [[0, 1], [1, 2], [2, 3], [3, 0]], xz: number[] = [];
  for (const [a, b] of edges) xz.push(nodes[a * 2], nodes[a * 2 + 1], (nodes[a * 2] + nodes[b * 2]) / 2, (nodes[a * 2 + 1] + nodes[b * 2 + 1]) / 2, nodes[b * 2], nodes[b * 2 + 1]);
  const all = (v: number): Uint8Array => new Uint8Array(4).fill(v);
  return {
    nodes: { count: 4, xz: Float32Array.from(nodes), flags: all(0) },
    edges: {
      count: 4, from: Uint32Array.from(edges, (e) => e[0]), to: Uint32Array.from(edges, (e) => e[1]), class: all(5), lanesForward: all(1), lanesBackward: Uint8Array.of(1, 1, 0, 1), speed: all(50),
      width: new Float32Array(4).fill(6), flags: all(16 | 32), name: Uint32Array.of(1, 1, 2, 2), osm: new Uint32Array(4), start: Uint32Array.of(0, 3, 6, 9, 12),
    },
    points: { count: 12, xz: Float32Array.from(xz), y: new Float32Array(12) }, names: ['', 'Uzun Çarşı Caddesi', 'Dar Sokak'],
  };
}

describe('search results', () => {
  it('lists one thing once, two of the same name far apart twice', () => {
    const hits = [{ name: 'Galata Köprüsü', x: 0, z: 0 }, { name: 'GALATA KÖPRÜSÜ', x: 30, z: 10 }, { name: 'Galata Köprüsü', x: 5000, z: 0 }, { name: 'Galata Kulesi', x: 0, z: 0 }];
    expect(distinct(hits)).toEqual([hits[0], hits[2], hits[3]]);
  });
});

describe('routes', () => {
  const index = new RoadIndex(town()), router = new Router(index);
  it('takes the direct street', () => {
    const r = router.route({ x: 80, z: 105 }, { x: 20, z: 105 }, true)!;
    expect(r.length).toBeCloseTo(60);
  });
  it('respects one-way streets, but not on foot', () => {
    expect(router.route({ x: 20, z: 105 }, { x: 80, z: 105 }, true)!.length).toBeCloseTo(340);
    expect(router.route({ x: 20, z: 105 }, { x: 80, z: 105 }, false)!.length).toBeCloseTo(60);
  });
  it('is continuous and ends on the street next to the goal', () => {
    const { points } = router.route({ x: 50, z: -3 }, { x: 97, z: 60 }, true)!, n = points.length;
    expect([points[0], points[2], points[n - 3], points[n - 1]]).toEqual([50, 0, 100, 60]);
    for (let i = 3; i < n; i += 3) expect(Math.hypot(points[i] - points[i - 3], points[i + 2] - points[i - 1])).toBeLessThan(51);
  });
  it('gives up where no street is', () => expect(router.route({ x: 0, z: 0 }, { x: 9000, z: 9000 }, true)).toBeNull());
  it('stops the taxi on the right-hand side', () => expect(router.kerb({ x: 30, z: -10 })).toMatchObject({ x: 30, z: 1.8 }));
});

describe('street names', () => {
  it('joins pieces of a street and shortens its name', () => {
    expect(shortStreet('Bağdat Caddesi')).toBe('Bağdat Cad.');
    const labels = streetLabels(new RoadIndex(town()), { x0: -10, z0: -10, x1: 200, z1: 200 }, 8);
    expect(labels.map((l) => l.text)).toContain('Uzun Çarşı Cad.');
  });
});

describe('guide', () => {
  it('finds the place on the way', () => expect(closest([[0, 0, 0], [100, 0, 0], [100, 0, 100]], 98, 50)).toMatchObject({ i: 1, x: 100, z: 50 }));
});

describe('discovery', () => {
  const grid = { cell: 64, width: 4, height: 2, x: 0, z: 0, data: Uint16Array.of(0, 1, 1, 2, 0, 1, 3, 2) };
  const index = { neighbourhoods: [{ municipality: '', name: '' }, { municipality: 'Fatih', name: 'Balat Mahallesi' }, { municipality: 'Şişli', name: 'Bozkurt Mahallesi' }, { municipality: 'Fatih', name: 'Fener' }] };
  it('counts what was visited and survives a save', () => {
    const d = new Discovery(grid, index, []);
    expect(d.visit(70, 10, 5)).toBe(true);
    expect(d.visit(140, 10, 5)).toBe(false);
    expect(d.visit(10, 10, 5)).toBe(false);
    expect(d.time.get('Fatih')).toBe(10);
    const again = new Discovery(grid, index, []);
    again.load(JSON.parse(JSON.stringify(d.save())));
    expect(again.isVisited(1)).toBe(true);
    expect(again.visitedOf(again.municipalities.find((m) => m.name === 'Fatih')!)).toBe(1);
    again.load(null);
    expect(again.count).toBe(0);
  });
  it('puts names inside their area', () => {
    const d = new Discovery(grid, index, []);
    for (const [i, n] of d.neighbourhoods.entries()) if (n) expect(d.at(n.x, n.z)).toBe(i);
  });
});

it('sorts places of worship and keeps nameless hospitals', () => {
  expect(placeKind('amenity.place_of_worship', 'Ortaköy Camii')).toBe('mosque');
  expect(placeKind('amenity.place_of_worship', 'Aya Triada Kilisesi')).toBe('church');
  expect(placeKind('amenity.hospital')).toBe('hospital');
  expect(placeKind('tourism.museum')).toBeNull();
  expect(placeKind('shop.bakery', 'Fırın')).toBeNull();
});

it('charges at least the short ride', () => {
  const price = (id: string): number => ({ 'fare.taxi-start': 65, 'fare.taxi-km': 44, 'fare.taxi-min': 210, 'fare.taxi-minute': 9 })[id]!;
  expect(fare(400, 60, price)).toBe(210);
  expect(fare(10000, 1500, price)).toBe(560);
});
