import type { TilePoi } from '@contracts';
import { directionToYaw } from '@core';
import { linesOf } from '../shapes/kinds.ts';
import type { Street } from './lines.ts';
import type { Planner } from './planner.ts';
import { BENCH, CAFES, GYM, NATIONAL, PLACES, PLAYGROUND, STALLS } from './rules.ts';

interface Local { poi: TilePoi; x: number; z: number }

/** Street whose kerb is nearest, with the point on its middle line and the side on which (x, z) lies. */
export function streetAt(p: Planner, x: number, z: number, max: number, accept: (s: Street) => boolean): { street: Street; x: number; z: number; dx: number; dz: number; side: 1 | -1 } | null {
  let best = max, out: ReturnType<typeof streetAt> = null;
  for (const street of p.streets) {
    if (street.hidden || !accept(street)) continue;
    const step = 4;
    for (let s = Math.min(1, street.length / 2); s < street.length; s += step) {
      const q = street.at(s), rx = x - q.x, rz = z - q.z;
      if (Math.abs(rx) > max + step || Math.abs(rz) > max + step) continue;
      const t = Math.max(-step / 2, Math.min(step / 2, rx * q.dx + rz * q.dz)), d = Math.hypot(rx - q.dx * t, rz - q.dz * t);
      if (d < best) {
        best = d;
        out = { street, x: q.x + q.dx * t, z: q.z + q.dz * t, dx: q.dx, dz: q.dz, side: rx * -q.dz + rz * q.dx >= 0 ? 1 : -1 };
      }
    }
  }
  return out;
}

const DRIVEN = new Set(['primary', 'secondary', 'tertiary', 'residential', 'living', 'trunk', 'busway', 'service']);
const TAXI_RANKS = ['ÇINAR TAKSİ', 'SAHİL TAKSİ', 'YILDIZ TAKSİ', 'GÜVEN TAKSİ', 'MERKEZ TAKSİ', 'LALE TAKSİ'];

/** Everything the map knows by itself. */
export function mapPlaces(p: Planner): void {
  const { tile } = p.site, local: Local[] = tile.pois.map((poi) => ({ poi, x: poi.x - tile.x, z: poi.z - tile.z })), stops: Local[] = [];
  for (const { poi, x, z } of local) {
    const name = (poi.name ?? '').toLocaleUpperCase('tr'), free = poi.building < 0;
    if (poi.type === 'highway.bus_stop') {
      if (stops.some((s) => Math.hypot(s.x - x, s.z - z) < 14)) continue;
      stops.push({ poi, x, z });
      busStop(p, x, z, name || 'DURAK', poi.id);
    } else if (poi.type === 'railway.tram_stop') p.around('@stop-tram', x, z, poi.yaw, 9, { lines: [name || 'TRAMVAY', 'T1'] });
    else if (poi.type === 'railway.subway_entrance') p.around('@metro', x, z, poi.yaw, 7, { soft: true, lines: [name || 'METRO'] });
    else if (poi.type === 'amenity.ferry_terminal') p.around('@ferry', x, z, poi.yaw, 14, { lines: [name || 'İSKELE'] });
    else if (poi.type === 'amenity.taxi') roadside(p, '@taxi', x, z, 12, [name && name.length < 22 ? name : TAXI_RANKS[poi.id % TAXI_RANKS.length]!]) || p.around('@taxi', x, z, poi.yaw, 6, { soft: true, lines: [name || TAXI_RANKS[0]!] });
    else if (poi.type === 'highway.street_lamp') p.around(p.site.campus(x, z) ? 'lamp-campus' : 'lamp-park', x, z, poi.yaw, 3, { soft: true });
    else if (poi.type === 'amenity.atm') {
      if (free) p.around('atm', x, z, poi.yaw, 5);
      else front(p, 'atm-wall', x, z);
    } else if (poi.type === 'amenity.bank') front(p, 'atm-wall', x + Math.cos(poi.yaw) * 2.6, z - Math.sin(poi.yaw) * 2.6);
    else if (free && PLACES[poi.type]) {
      const { kinds, reach, soft } = PLACES[poi.type]!, kind = kinds[poi.id % kinds.length]!;
      p.around(kind === '@bench' ? BENCH[p.area(x, z).quarter] : kind, x, z, poi.yaw, reach, { soft });
    }
  }
  for (const { poi, x, z } of local) {
    if (NATIONAL.has(poi.type)) p.slide('flag-pole', x, z, -Math.sin(poi.yaw), -Math.cos(poi.yaw), 1.2, 9, poi.yaw + Math.PI / 2, { soft: true });
    else if (poi.type === 'amenity.marketplace') market(p, x, z);
    else if (poi.type === 'leisure.playground') scatter(p, PLAYGROUND, x, z, 9, 6);
    else if (poi.type === 'leisure.fitness_station') scatter(p, GYM, x, z, 5, 5);
  }
}

function busStop(p: Planner, x: number, z: number, name: string, id: number): void {
  const hit = streetAt(p, x, z, 16, (s) => DRIVEN.has(s.cls) && !s.bridge);
  if (!hit) return void p.around('@stop-bus', x, z, 0, 5, { soft: true, lines: [name, linesOf(id)] });
  const { street, dx, dz, side } = hit, nx = -dz * side, nz = dx * side, yaw = directionToYaw(-nx, -nz), { half } = street;
  const shelter = p.slide(`@shelter:${id % 5}`, hit.x, hit.z, nx, nz, half + 0.6, half + 4.5, yaw, { soft: true, lines: [name] });
  // The pole stands at the head of the stop, where the front door of the bus opens. Traffic drives on the right.
  const ahead = shelter ? 3.4 : 0;
  p.slide('@stop-bus', hit.x + dx * side * ahead, hit.z + dz * side * ahead, nx, nz, half, half + 2, directionToYaw(-dx * side, -dz * side), { soft: true, lines: [name, linesOf(id)] });
}

function roadside(p: Planner, kind: string, x: number, z: number, max: number, lines: string[]): boolean {
  const hit = streetAt(p, x, z, max, (s) => DRIVEN.has(s.cls) && !s.bridge);
  if (!hit) return false;
  const nx = -hit.dz * hit.side, nz = hit.dx * hit.side;
  return p.slide(kind, hit.x, hit.z, nx, nz, hit.street.half, hit.street.half + 3, directionToYaw(-hit.dx, -hit.dz), { soft: true, lines });
}

function front(p: Planner, kind: string, x: number, z: number): void {
  const w = p.walls.near(x, z, 5, 0.8);
  if (w && !p.site.nearDoor(w.x + w.wall.nx * 0.9, w.z + w.wall.nz * 0.9, 1.5)) p.hang(kind, w.x, w.z, w.wall.nx, w.wall.nz);
}

/** Tables along the front of cafes and restaurants, as far as the pavement allows. */
export function terraces(p: Planner): void {
  const { tile } = p.site;
  for (const poi of tile.pois) {
    const kinds = CAFES[poi.type];
    if (!kinds || poi.building < 0) continue;
    const w = p.walls.near(poi.x - tile.x, poi.z - tile.z, 4, 0.2);
    if (!w) continue;
    const { nx, nz, ax, az, bx, bz, length } = w.wall, ux = (bx - ax) / length, uz = (bz - az) / length, yaw = directionToYaw(nx, nz), kind = kinds[poi.id % kinds.length]!;
    let set = 0;
    for (const t of [1.9, -1.9, 3.9, -3.9, 5.9]) {
      const x = w.x + ux * t, z = w.z + uz * t, along = (x - ax) * ux + (z - az) * uz;
      if (set === 4 || along < 0.4 || along > length - 0.4) continue;
      // Guests sit side by side with the wall, face to face along the street.
      if (p.slide(kind, x, z, nx, nz, 0.55, 1.5, yaw, { wall: true, lane: 'front' })) set++;
    }
  }
}

/** Two rows of stalls in the streets around a market. */
function market(p: Planner, x: number, z: number): void {
  let left = 26;
  for (const street of p.streets) {
    if (street.hidden || street.bridge || !['pedestrian', 'living', 'footway'].includes(street.cls) || street.length < 9) continue;
    for (let s = 2; s < street.length - 2 && left > 0; s += 3.6) {
      const q = street.at(s);
      if (Math.hypot(q.x - x, q.z - z) > 70) continue;
      for (const side of [1, -1]) {
        const nx = -q.dz * side, nz = q.dx * side;
        if (p.slide(p.rng.pick(STALLS), q.x, q.z, nx, nz, 1.9, 4, directionToYaw(-nx, -nz), { lane: 'front', wall: true })) left--;
      }
    }
  }
  if (left > 20) scatter(p, STALLS, x, z, 14, 6);
}

function scatter(p: Planner, kinds: readonly string[], x: number, z: number, radius: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2, r = radius * (0.45 + 0.4 * (i % 2));
    p.around(kinds[i % kinds.length]!, x + Math.sin(t) * r, z + Math.cos(t) * r, t, 4, { soft: true });
  }
}
