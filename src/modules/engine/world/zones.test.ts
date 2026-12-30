import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { DistrictManifest, FarData, WorldPack } from '@contracts';
import { GeoFrame } from '@core';
import { groundIndex, TREE_KINDS } from '@kit/world/index.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import type { DistrictMap } from './district-map.ts';
import type { FarGrid } from './far-grid.ts';
import { Zones } from './zones.ts';

const frame = new GeoFrame(pack as unknown as WorldPack);
/** The far city with a single building, w1 in tile 0_0; the zones need no more of it. */
const far = {
  buildings: { count: 1, tiles: ['0_0'], start: Uint32Array.of(0, 1), osm: Float64Array.of(1), neighbourhood: Uint16Array.of(0) }, neighbourhood: { cell: 64 },
} as unknown as FarData;

function zonesOf(manifests: DistrictManifest[], city = far): Zones {
  const districts = { all: new Map(manifests.map((d) => [d.id, d])), byNumber: () => undefined } as unknown as DistrictMap;
  return new Zones(frame, city, { neighbourhood: () => 0 } as unknown as FarGrid, districts, async () => 0);
}

const landmark = (id: string, clear: unknown): object => ({ id, at: [41.02, 28.975], headingDeg: 0, height: 5, radius: 5, clear });
const district = (landmarks: object[]): DistrictManifest => ({ id: 'd', center: [41.02, 28.975], landmarks }) as unknown as DistrictManifest;

it('leaves out only the entry that is wrong and takes both ways to write a circle', async () => {
  const zones = zonesOf([district([
    landmark('good', { circle: { at: [41.0195, 28.976], radius: 20 } }), landmark('as-in-terrain', { circle: [41.0195, 28.9765], radius: 30, what: ['trees'] }),
    landmark('no-radius', { circle: [41.02, 28.975] }), landmark('nonsense', { polygon: 7 }), landmark('by-id', { osm: ['w1'] }),
  ])]);
  expect(zones.broken).toHaveLength(2);
  expect(zones.broken[0]).toMatch(/^d\/no-radius: clear: a circle needs/);
  const { clears } = await zones.edits('0_0');
  expect(clears.map((c) => c.circle?.[2])).toEqual([20, 30, undefined]);
  expect(clears[1]!.what).toEqual(['trees']);
});

it('hands over ground and rows of trees, and repaints the city far away', async () => {
  const outline = [[41.021, 28.974], [41.021, 28.976], [41.019, 28.976], [41.019, 28.974]] as const, data = new Uint8Array(16).fill(groundIndex('yard'));
  const wide = { ...far, ground: { cell: 100, width: 4, height: 4, x: -200, z: -200, data } } as FarData, d = {
    ...district([]), ground: [{ polygon: outline, change: { yard: 'grass' }, pavers: true }, { polygon: outline, change: { yard: 'gras' } }],
    trees: [{ kind: 'plane', line: [[41.02, 28.975], [41.02, 28.9762]], spacing: 10, height: 18 }, { kind: 'larch', line: outline, spacing: 10, height: 18 }, { kind: 'old-pine', at: [[41.0195, 28.9755]], height: 17 }],
  } as unknown as DistrictManifest;
  const zones = zonesOf([d], wide), { grounds, planted } = await zones.edits('0_0');
  expect(zones.broken.map((b) => b.split(':')[1])).toEqual([' ground', ' trees']);
  expect(grounds!.map((g) => [g.change, g.pavers, g.kerbs])).toEqual([[[[groundIndex('yard'), groundIndex('grass')]], true, false]]);
  expect(planted).toHaveLength(12);
  const [x, z, kind, height] = planted!.at(-1)!;
  expect([TREE_KINDS[kind], Math.round(x), Math.round(z)]).toEqual(['old-pine', 42, 56]);
  expect(Math.abs(height - 17)).toBeLessThan(0.9);
  for (const [i, [x, z, kind, height]] of planted!.slice(0, -1).entries()) {
    expect(Math.hypot(x - i * 10, z)).toBeLessThan(0.6);
    expect(TREE_KINDS[kind]).toBe('plane');
    expect(Math.abs(height - 18)).toBeLessThanOrEqual(1.8);
  }
  zones.repaint();
  // The outline reaches 84 m to both sides and 111 m to north and south: only the middles 50 m away lie inside.
  expect([...data].map((v) => (v === groundIndex('grass') ? 1 : 0))).toEqual([0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0]);
});

it('can read every district of the game', () => {
  const root = new URL('../../../content/districts/', import.meta.url);
  const manifests = readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => JSON.parse(readFileSync(new URL(`${e.name}/district.json`, root), 'utf8')) as DistrictManifest);
  expect(manifests.length).toBeGreaterThan(5);
  expect(zonesOf(manifests).broken).toEqual([]);
});
