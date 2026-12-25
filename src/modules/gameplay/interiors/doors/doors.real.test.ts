import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { InteriorDef, TileData, WorldPack } from '@contracts';
import '@contracts/ext/interiors.ts';
import { GeoFrame } from '@core';
import { openTile } from '@kit/world/index.ts';
import grounds from '../../../../../worlds/ground.json' with { type: 'json' };
import pack from '../../../../../worlds/istanbul/world.json' with { type: 'json' };
import { findDoorstep } from './doorstep.ts';

/** The doors of the rooms on the real map: in a house, and not in the middle of a street. */
const defs = import.meta.glob<InteriorDef>('/src/content/interiors/*/index.ts', { eager: true, import: 'default' });
const frame = new GeoFrame(pack as unknown as WorldPack), tiles = new Map<string, TileData>();
const file = (key: string): string => `public/worlds/istanbul/tiles/${key}.owt`;

async function open(x: number, z: number): Promise<void> {
  const tx = Math.floor(x / 512), tz = Math.floor(z / 512), key = `${tx}_${tz}`;
  if (tiles.has(key) || !existsSync(file(key))) return;
  const b = readFileSync(file(key)), bytes = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  const { poiTypes } = JSON.parse(readFileSync('public/worlds/istanbul/index.json', 'utf8')) as { poiTypes: string[] };
  tiles.set(key, await openTile({ key: key as TileData['key'], tx, tz, bytes, poiTypes, patches: [], clears: [], districts: {}, overrides: {} }));
}
const ground = (x: number, z: number): string => {
  const t = tiles.get(`${Math.floor(x / 512)}_${Math.floor(z / 512)}`);
  return t ? grounds[t.ground[Math.floor(z - t.z) * 512 + Math.floor(x - t.x)]!]!.id : 'nothing';
};

const rooms = Object.values(defs).filter((d) => d.door);
it.skipIf(!existsSync('public/worlds/istanbul/tiles')).each(rooms.map((d) => [d.id, d] as const))('%s has a doorstep', async (_, def) => {
  const { x, z } = frame.toLocal(def.door!.at);
  for (const dx of [-40, 40]) for (const dz of [-40, 40]) await open(x + dx, z + dz);
  const step = findDoorstep({ isInsideBuilding: (a, b) => ground(a, b) === 'building', isWater: (a, b) => /sea|water/.test(ground(a, b)), surfaceHeight: () => 0 }, x, z, def.door!.headingDeg);
  if (process.env.OWI_LIST) console.log(def.id, ground(x, z), step && [Math.hypot(step.position[0] - x, step.position[2] - z).toFixed(1), ground(step.position[0], step.position[2]), [2, 4, 6].map((d) => ground(step.position[0] - Math.sin(step.yaw) * d, step.position[2] - Math.cos(step.yaw) * d)).join('>')]);
  expect(ground(x, z), 'the point on the map lies in a house').toBe('building');
  expect(step).not.toBeNull();
  // People step out onto the pavement or a yard, not in front of a car.
  expect(ground(step!.position[0], step!.position[2])).not.toMatch(/^(road|rail|sea|water|building)/);
}, 30000);
