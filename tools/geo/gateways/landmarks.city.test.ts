/** No landmark stands in a street for cars: every road of the compiled map against the walls of every landmark model (issue #77). */
import RAPIER from '@dimforge/rapier3d-compat';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { DistrictManifest, LandmarkEntry, TileData, WorldIndex } from '@contracts';
import { headingToYaw } from '@core';
import { decodeTile, openRoads, osmKey, ROAD_FLAGS, sampleHeight } from '@kit/world/index.ts';
import { gunzip } from '../../../src/core/columns/columns.ts';
import build from '../../../src/modules/engine/landmarks/jobs/build.ts';
import silhouettes from '../../../src/modules/engine/landmarks/jobs/silhouettes.ts';
import { staticDescs } from '../../../src/modules/engine/physics/shapes.ts';
import { Streets } from './streets.ts';

const ROOT = new URL('../../../', import.meta.url), WORLD = new URL('public/worlds/istanbul/', ROOT), here = existsSync(new URL('roads.owc', WORLD));
/** Streets that may meet a wall, `district/landmark way`, each with its reason. */
const ALLOWED: ReadonlySet<string> = new Set([]);
/** Where a car is: across the lane from its middle, and above the road. */
const ACROSS = [-0.9, 0, 0.9], ABOVE = [0.6, 1.4, 2.4];

const read = (file: string): ArrayBuffer => {
  const b = readFileSync(new URL(file, WORLD));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

describe.runIf(here)('streets past the landmarks of the city', () => {
  let streets: Streets, poiTypes: WorldIndex['poiTypes'];
  const tiles = new Map<string, TileData['heights'] | null>();
  const height = async (x: number, z: number): Promise<number> => {
    const tx = Math.floor(x / 512), tz = Math.floor(z / 512), key = `${tx}_${tz}`;
    if (!tiles.has(key)) tiles.set(key, existsSync(new URL(`tiles/${key}.owt`, WORLD)) ? decodeTile(await gunzip(read(`tiles/${key}.owt`)), poiTypes).heights : null);
    const h = tiles.get(key);
    return h ? sampleHeight(h, x - tx * 512, z - tz * 512) : 0;
  };

  beforeAll(async () => {
    await RAPIER.init();
    poiTypes = (JSON.parse(readFileSync(new URL('index.json', WORLD), 'utf8')) as WorldIndex).poiTypes;
    streets = new Streets(await openRoads(read('roads.owc')));
  });

  /** Streets that run into a wall of this landmark, as readable lines. */
  async function blocked(district: string, l: LandmarkEntry): Promise<string[]> {
    const { edges: E, points: P, names } = streets.roads, x = (l.at[1] - 28.975) * 84109.8, z = (41.02 - l.at[0]) * 111054.3, r = l.radius + 6;
    const near = [...streets.near(x - r, z - r, x + r, z + r)];
    if (!near.length) return [];
    const file = `${district}/${l.file}`, yaw = headingToYaw(l.headingDeg), c = Math.cos(yaw), s = Math.sin(yaw);
    let y = l.y ?? Infinity;
    if (l.y === undefined) {
      const { output: [q] } = await silhouettes([{ file, id: l.id }]);
      if (!q || 'error' in q) throw new Error(`cannot build ${file}`);
      for (let i = 0; i < q.feet.length; i += 2) y = Math.min(y, await height(x + q.feet[i]! * c + q.feet[i + 1]! * s, z + q.feet[i + 1]! * c - q.feet[i]! * s));
      y = Math.max(0, y);
    }
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    for (const q of staticDescs((await build({ file, id: l.id, lod: 0 })).output.model.colliders, [x, y, z], yaw)) world.createCollider(q);
    world.step();
    const found = new Map<string, string>();
    for (const e of near) for (let p = E.start[e]!; p + 1 < E.start[e + 1]!; p++) {
      const ax = P.xz[p * 2]!, az = P.xz[p * 2 + 1]!, ay = P.y[p]!, dx = P.xz[p * 2 + 2]! - ax, dz = P.xz[p * 2 + 3]! - az, dy = P.y[p + 1]! - ay, L = Math.hypot(dx, dz);
      if (L < 0.05 || Math.min(Math.hypot(ax - x, az - z), Math.hypot(ax + dx - x, az + dz - z)) > r + L) continue;
      const way = osmKey(E.osm[e]!), key = `${district}/${l.id} ${way}`;
      for (const off of ACROSS) for (const h of ABOVE) {
        if (found.has(key) || ALLOWED.has(key)) continue;
        const ox = ax - (dz / L) * off, oz = az + (dx / L) * off, hit = world.castRay(new RAPIER.Ray({ x: ox, y: ay + h, z: oz }, { x: dx, y: dy, z: dz }), 1, true);
        if (!hit) continue;
        const t = hit.timeOfImpact, hx = ox + dx * t, hz = oz + dz * t;
        // A tunnel well under or over the ground has the hill between it and the model.
        if (E.flags[e]! & ROAD_FLAGS.tunnel && Math.abs(ay + dy * t - (await height(hx, hz))) > 1.2) continue;
        found.set(key, `${district}/${l.id}: ${names[E.name[e]!] || 'unnamed street'} (${way}) meets a wall ${h} m above the road at ${(41.02 - hz / 111054.3).toFixed(6)},${(28.975 + hx / 84109.8).toFixed(6)}`);
      }
    }
    world.free();
    return [...found.values()];
  }

  it('meet no wall, pier, step or stair: two wheels and the middle of every street', { timeout: 300_000 }, async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const districts = new URL('src/content/districts/', ROOT), lines: string[] = [];
    for (const d of readdirSync(districts)) {
      const manifest = new URL(`${d}/district.json`, districts);
      if (!existsSync(manifest)) continue;
      const m = JSON.parse(readFileSync(manifest, 'utf8')) as DistrictManifest;
      for (const l of m.landmarks) lines.push(...(await blocked(m.id, l)));
    }
    expect(lines, `a landmark stands in the carriageway:\n${lines.join('\n')}`).toEqual([]);
  });
});
