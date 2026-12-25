import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { DistrictManifest, FarData, WorldPack } from '@contracts';
import { GeoFrame } from '@core';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import type { DistrictMap } from './district-map.ts';
import type { FarGrid } from './far-grid.ts';
import { Zones } from './zones.ts';

const frame = new GeoFrame(pack as unknown as WorldPack);
/** The far city with a single building, w1 in tile 0_0; the zones need no more of it. */
const far = {
  buildings: { count: 1, tiles: ['0_0'], start: Uint32Array.of(0, 1), osm: Float64Array.of(1), neighbourhood: Uint16Array.of(0) }, neighbourhood: { cell: 64 },
} as unknown as FarData;

function zonesOf(manifests: DistrictManifest[]): Zones {
  const districts = { all: new Map(manifests.map((d) => [d.id, d])), byNumber: () => undefined } as unknown as DistrictMap;
  return new Zones(frame, far, { neighbourhood: () => 0 } as unknown as FarGrid, districts, async () => 0);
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

it('can read every district of the game', () => {
  const root = new URL('../../../content/districts/', import.meta.url);
  const manifests = readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => JSON.parse(readFileSync(new URL(`${e.name}/district.json`, root), 'utf8')) as DistrictManifest);
  expect(manifests.length).toBeGreaterThan(5);
  expect(zonesOf(manifests).broken).toEqual([]);
});
