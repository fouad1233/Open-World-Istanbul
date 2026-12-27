import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { FarData, RoadGraphService, TileData, WorldIndex } from '@contracts';
import type { TileIndexData } from '@contracts/ext/world.ts';
import { openTile } from '@kit/world/open-tile.ts';
import { standOn } from '@kit/vehicle/stand.ts';
import { hasMap, openCity, toLocal } from './bench.ts';
import { Net, point } from './net/net.ts';

interface Queries { add(tile: unknown): void; surfaceHeight(x: number, z: number, yMax: number): number }
const queries = import.meta.glob<{ GroundQueries: new (far: unknown, tiles: WorldIndex['tiles']) => Queries }>('/src/modules/engine/world/ground-queries.ts');
const indexing = import.meta.glob<{ buildTileIndex(t: TileData): TileIndexData }>('/src/modules/engine/world/tile-index.ts');
const FOLDER = 'public/worlds/istanbul/';

/** Where the ground is steep, or in several storeys. */
const PLACES = {
  Beyoglu: [41.0275, 28.9745], Barbaros: [41.0480, 29.0100], 'first bridge': [41.0475, 29.0290], 'second bridge': [41.0905, 29.0560], Cevahir: [41.0635, 28.992], Karakoy: [41.0232, 28.976], Uskudar: [41.0262, 29.0155],
  Kadikoy: [40.9905, 29.025], Taksim: [41.037, 28.985], Zincirlikuyu: [41.068, 29.013], Fener: [41.029, 28.949], Heybeliada: [40.876, 29.091],
} as const;

describe.skipIf(!hasMap)('lanes and the ground of the real map', () => {
  let roads: RoadGraphService, net: Net;
  beforeAll(async () => {
    const city = await openCity(() => 0);
    roads = city;
    net = new Net(city, city.signals);
  }, 60_000);

  it.each(Object.entries(PLACES))('cars stand on the street around %s', async (name, [lat, lon]) => {
    const { GroundQueries } = await Object.values(queries)[0](), { buildTileIndex } = await Object.values(indexing)[0]();
    const c = toLocal(lat, lon), tiles: Array<{ tx: number; tz: number }> = [], world = JSON.parse(readFileSync(`${FOLDER}index.json`, 'utf8')) as WorldIndex, t0 = Math.floor(c.x / 512), u0 = Math.floor(c.z / 512);
    for (let j = u0 - 1; j <= u0 + 1; j++) for (let i = t0 - 1; i <= t0 + 1; i++) if (existsSync(`${FOLDER}tiles/${i}_${j}.owt`)) tiles.push({ tx: i, tz: j });
    const ground = new GroundQueries({} as FarData, tiles as unknown as WorldIndex['tiles']);
    for (const { tx, tz } of tiles) {
      const file = readFileSync(`${FOLDER}tiles/${tx}_${tz}.owt`), bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
      const data = await openTile({ key: `${tx}_${tz}`, tx, tz, bytes, poiTypes: (world as unknown as { poiTypes: string[] }).poiTypes ?? [], patches: [], clears: [], districts: [], overrides: [] } as unknown as Parameters<typeof openTile>[0]);
      ground.add({ data, index: buildTileIndex(data) });
    }
    const at = point(), stand = { y: 0, pitch: 0, roll: 0 }, all: Record<string, { before: number[]; after: number[]; off: number[]; worst: string; most: number }> = {};
    for (const id of roads.edgesNear(c.x, c.z, 480)) {
      if (!roads.allows(id, 'car')) continue;
      for (const sign of [0, 1]) {
        const arc = net.arc(id * 2 + sign), e = arc.edge;
        if (!(sign ? e.lanesBackward : e.lanesForward)) continue;
        const kind = e.tunnel ? 'tunnel' : e.bridge ? 'bridge' : 'street', r = (all[kind] ??= { before: [], after: [], off: [], worst: '', most: 0 });
        for (let lane = 0; lane < arc.lanes; lane++) for (let s = 3; s < arc.length - 3; s += 4) {
          net.at(arc, s, net.laneAt(arc, lane), at);
          if (Math.max(Math.abs(at.x - c.x), Math.abs(at.z - c.z)) > 500) continue;
          const yaw = Math.atan2(-at.tx, -at.tz), y = at.y, under = (x: number, z: number): number => ground.surfaceHeight(x, z, y + 1.2);
          standOn(under, at.x, at.z, yaw, -1.3, 1.3, 0.75, stand);
          let before = 0, after = 0;
          for (const f of [-1.3, 1.3]) for (const w of [-0.75, 0.75]) {
            const g = under(at.x + w * Math.cos(yaw) + f * Math.sin(yaw), at.z - w * Math.sin(yaw) + f * Math.cos(yaw));
            before = Math.max(before, Math.abs(y - f * at.slope - g));
            after = Math.max(after, Math.abs(stand.y - f * Math.tan(stand.pitch) - w * Math.tan(stand.roll) - g));
          }
          r.before.push(before);
          r.after.push(after);
          r.off.push(y - stand.y);
          if (Math.abs(y - stand.y) > r.most) [r.most, r.worst] = [Math.abs(y - stand.y), `${(y - stand.y).toFixed(2)} m, ${e.class} at ${at.x.toFixed(0)},${at.z.toFixed(0)}`];
        }
      }
    }
    for (const [kind, { before, after, off, worst }] of Object.entries(all)) {
      const n = before.length, q = (l: number[], p: number): string => [...l].sort((a, b) => a - b)[Math.floor(p * (n - 1))].toFixed(2), over = (l: number[], m: number): string => `${((100 * l.filter((v) => v > m).length) / n).toFixed(1)}%`;
      console.log(`${name} ${kind} n=${n} | wheels off, lane: p50 ${q(before, 0.5)} p95 ${q(before, 0.95)} >5cm ${over(before, 0.05)} >20cm ${over(before, 0.2)} | stood: p95 ${q(after, 0.95)} >5cm ${over(after, 0.05)} | lane-ground p2 ${q(off, 0.02)} p98 ${q(off, 0.98)} worst ${worst}`);
    }
    expect(all.street.after.filter((v) => v > 0.05).length / all.street.after.length).toBeLessThan(0.02);
  }, 60_000);
});
