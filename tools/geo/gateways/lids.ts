import type { TileData } from '../../../src/contracts/index.ts';
import { BUILDING_KINDS, osmKey, ROAD_FLAGS, sampleHeight } from '../../../src/kit/world/index.ts';
import { LEVEL, ringsOf, type Streets } from './streets.ts';

export interface FlatLid { osm: number; tile: string; x: number; z: number; /** Metres the lid stands above the ground on both sides of the street. */ hump: number; /** Metres the street lies below that ground. */ sunk: number; house: string | null; name: string }

const median = (a: number[]): number => a.sort((p, q) => p - q)[Math.floor(a.length / 2)] ?? 0;

/**
 * The map lays a lid over every short tunnel. Where the street does not dip, the lid stands in the air like a slab across the way:
 * `house` names the building that the "tunnel" runs through.
 */
export function flatLids(tile: TileData, streets: Streets): FlatLid[] {
  const { edges: E, points: P, names } = streets.roads, out: FlatLid[] = [];
  for (const d of tile.decks) {
    if (d.kind !== 'lid') continue;
    let cx = 0, cz = 0;
    const n = d.positions.length / 3;
    for (let i = 0; i < n; i++) [cx, cz] = [cx + d.positions[i * 3]! / n, cz + d.positions[i * 3 + 2]! / n];
    const own = [...streets.near(cx + tile.x - 60, cz + tile.z - 60, cx + tile.x + 60, cz + tile.z + 60)].filter((e) => E.osm[e] === d.osm && E.flags[e]! & ROAD_FLAGS.tunnel);
    if (!own.length) continue;
    // Height of the street in the tunnel against that of the streets it comes from, and the lid against the ground at its rim.
    const floor: number[] = [], rim: number[] = [], top: number[] = [];
    for (const e of own) for (let p = E.start[e]!; p < E.start[e + 1]!; p++) floor.push(P.y[p]!);
    const line = own.map((e) => streets.line(e, tile.x, tile.z)), away = (x: number, z: number): number => Math.min(...line.flatMap((l) => l.map((_, i) => (i % 2 || i + 2 >= l.length ? Infinity : toLine(x, z, l[i]!, l[i + 1]!, l[i + 2]!, l[i + 3]!)))));
    for (let i = 0; i < n; i++) {
      const x = d.positions[i * 3]!, z = d.positions[i * 3 + 2]!, a = away(x, z);
      if (a < 2.5) top.push(d.positions[i * 3 + 1]!);
      if (a > E.width[own[0]!]! / 2 + 6.5) rim.push(sampleHeight(tile.heights, x, z));
    }
    const sunk = median(rim) - Math.min(...floor), hump = median(top) - median(rim);
    if (!rim.length || !top.length || hump < 2 || sunk > 2.2) continue;
    let house: string | null = null;
    const b = tile.buildings;
    for (let p = 0; p < b.count && !house; p++) {
      const v = b.ringStart[b.polyStart[p]!]!;
      if (Math.hypot(b.xz[v * 2]! - cx, b.xz[v * 2 + 1]! - cz) > 90 || BUILDING_KINDS[b.kind[p]!] === 'roof') continue;
      const rings = ringsOf(tile, p);
      if (own.some((e) => { const h = streets.inside(e, tile, rings); return h.metres > 1 && Math.abs(h.above) < LEVEL; })) house = osmKey(b.osm[p]!);
    }
    out.push({ osm: d.osm, tile: tile.key, x: Math.round(cx + tile.x), z: Math.round(cz + tile.z), hump: +hump.toFixed(1), sunk: +sunk.toFixed(1), house, name: names[E.name[own[0]!]!] ?? '' });
  }
  return out;
}

function toLine(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
