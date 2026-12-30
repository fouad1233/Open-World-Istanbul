import { directionToYaw } from '@core';
import { TILE_SIZE } from '@kit/world/index.ts';
import type { LampMap } from './lamps.ts';
import type { Street } from './lines.ts';
import type { Planner } from './planner.ts';
import { BENCH, BOLLARD, BOLLARD_SHARE, OLD_LAMP, RULES, WALKWAY, type Quarter, type Rule } from './rules.ts';

const STEP = 5;

/** Kerb and wall rows of every street, by the rules of `rules.ts`. */
export function sidewalks(p: Planner): void {
  const last = new Map<Rule, Array<[number, number]>>(), { rng } = p, { density } = p.input;
  for (const street of p.streets) {
    const walkway = WALKWAY[street.cls];
    if (!walkway || street.hidden || street.bridge || street.length < 12) continue;
    const share = walkway === 'foot' ? 0 : 1;
    for (const side of [1, -1] as const) {
      if (share) bollards(p, street, side);
      // Junctions stay clear.
      for (let s = 7; s < street.length - 6; s += STEP) {
        const at = s + rng.range(-1.5, 1.5), q = street.at(at);
        if (!p.site.inside(q.x, q.z)) continue;
        const { quarter } = p.area(q.x, q.z);
        for (const rule of RULES) {
          const chance = ((rule.per100[walkway] ?? 0) * STEP) / 100 * (rule.basic ? 1 : density);
          // The number is drawn first: leaving a rule out must not change the others.
          const drawn = rng.next();
          if (drawn > chance || (rule.quarters && !rule.quarters.includes(quarter))) continue;
          const near = last.get(rule) ?? [];
          if (near.some(([x, z]) => (x - q.x) ** 2 + (z - q.z) ** 2 < rule.gap ** 2)) continue;
          if (group(p, street, side, at, rule, quarter)) last.set(rule, [...near, [q.x, q.z]]);
        }
      }
    }
  }
}

function group(p: Planner, street: Street, side: 1 | -1, start: number, rule: Rule, quarter: Quarter): boolean {
  const { rng } = p, count = rule.group ? rng.int(...rule.group.count) : 1, kind = rng.pick(rule.kinds);
  let placed = 0;
  for (let i = 0; i < count; i++) {
    const s = start + i * (rule.group?.step ?? 0);
    if (s > street.length - 5) break;
    const q = street.at(s), nx = -q.dz * side, nz = q.dx * side, one = rule.kinds.length > 1 && rule.group && rule.face === 'any' ? rng.pick(rule.kinds) : kind;
    const yaw = rule.face === 'street' ? directionToYaw(-nx, -nz) : rule.face === 'walls' ? directionToYaw(nx, nz) : rule.face === 'along' ? directionToYaw(-q.dx * side, -q.dz * side) : rng.range(0, Math.PI * 2);
    const name = one === '@bench' ? BENCH[quarter] : one;
    if (rule.row === 'kerb') {
      const foot = street.cls === 'pedestrian', from = foot ? Math.max(1.6, street.half - 2.4) : street.half;
      if (p.slide(name, q.x, q.z, nx, nz, from, from + 2.4, yaw, { lane: foot ? 'any' : 'back' }) || (rule.face !== 'street' && p.slide(name, q.x, q.z, nx, nz, from, from + 2.4, yaw, {}))) placed++;
    } else if (atWall(p, q.x + nx * street.half, q.z + nz * street.half, name, rule)) placed++;
  }
  return placed > 0;
}

function atWall(p: Planner, x: number, z: number, kind: string, rule: Rule): boolean {
  const w = p.walls.near(x, z, 7, 0.5, (l) => rule.shops === undefined || l.shops === rule.shops);
  if (!w) return false;
  const { nx, nz } = w.wall, yaw = rule.face === 'along' ? directionToYaw(nz, -nx) : directionToYaw(nx, nz);
  if (p.site.nearDoor(w.x + nx, w.z + nz, 1.7)) return false;
  return p.slide(kind, w.x, w.z, nx, nz, 0.2, 1.4, yaw, { wall: true, lane: rule.face === 'along' ? 'any' : 'front' });
}

/** Rows of posts right behind the kerb: without them the pavement would be a car park. */
function bollards(p: Planner, street: Street, side: 1 | -1): void {
  const { rng } = p;
  for (let s = 5; s + 10 < street.length; s += 26) {
    const q = street.at(s), { quarter } = p.area(q.x, q.z), wanted = rng.next(), kind = rng.pick(BOLLARD[quarter]), count = rng.int(6, 13);
    if (wanted > (BOLLARD_SHARE[quarter][WALKWAY[street.cls]!] ?? 0) || !p.site.inside(q.x, q.z)) continue;
    for (let i = 0; i < count; i++) {
      const along = s + i * 1.6;
      if (along > street.length - 5) break;
      const b = street.at(along), nx = -b.dz * side, nz = b.dx * side;
      p.slide(kind, b.x, b.z, nx, nz, street.half + 0.25, street.half + 0.9, directionToYaw(-nx, -nz), { lane: 'back' });
    }
  }
}

/** Squares, parks and quays: a loose grid instead of rows. */
export function openGround(p: Planner, lit: LampMap): void {
  const { site, rng } = p;
  parkPaths(p, lit);
  for (let z = 6; z < TILE_SIZE; z += 12) for (let x = 6; x < TILE_SIZE; x += 12) {
    const px = x + rng.range(-3, 3), pz = z + rng.range(-3, 3), roll = rng.next(), yaw = Math.round(rng.range(0, 8)) * (Math.PI / 4);
    if (!site.inside(px, pz) || site.ground(px, pz) !== 'plaza' || site.toBlock(px, pz) < 3.5) continue;
    const { quarter } = p.area(px, pz);
    if (lit.clear(px, pz, 21) && p.place(site.campus(px, pz) ? 'lamp-campus' : OLD_LAMP[quarter], px, pz, yaw)) {
      lit.add(px, pz);
      p.place(BENCH[quarter], px + 1.3, pz, yaw, {});
      continue;
    }
    const kind = roll < 0.16 ? BENCH[quarter] : roll < 0.22 ? 'bin-litter' : roll < 0.29 ? 'tub-round' : roll < 0.33 ? 'bench-tree' : roll < 0.345 ? 'simit-cart' : roll < 0.355 ? 'chestnut-cart' : roll < 0.362 ? 'kiosk' : '';
    if (kind) p.place(kind, px, pz, yaw);
  }
  if (site.hasSea) shore(p, lit);
}

function parkPaths(p: Planner, lit: LampMap): void {
  const green = new Set(['park', 'grass', 'garden', 'dirt', 'scrub']);
  for (const street of p.streets) {
    if ((street.cls !== 'footway' && street.cls !== 'track' && street.cls !== 'cycleway') || street.hidden || street.bridge || street.length < 10) continue;
    for (let s = 6, n = 0; s < street.length; s += 12, n++) {
      const q = street.at(s), side = (n >> 1) % 2 ? 1 : -1, nx = -q.dz * side, nz = q.dx * side, out = street.half + 0.8;
      if (!p.site.inside(q.x + nx * out, q.z + nz * out) || !green.has(p.site.ground(q.x + nx * out, q.z + nz * out))) continue;
      const yaw = directionToYaw(-nx, -nz), { quarter } = p.area(q.x, q.z);
      if (n % 2 === 0) {
        if (lit.clear(q.x, q.z, 18) && p.slide(p.site.campus(q.x, q.z) ? 'lamp-campus' : 'lamp-park', q.x, q.z, nx, nz, street.half, street.half + 2, yaw, { soft: true })) lit.add(q.x, q.z);
      } else if (n % 4 === 1) p.slide(BENCH[quarter], q.x, q.z, nx, nz, street.half + 0.2, street.half + 2, yaw, { soft: true });
      else p.slide('bin-litter', q.x, q.z, nx, nz, street.half + 0.1, street.half + 1.5, yaw, { soft: true });
    }
  }
}

/** Anglers at the edge, benches with a view and a row of lamps behind them. */
function shore(p: Planner, lit: LampMap): void {
  const { site, rng } = p, seats: Array<[number, number]> = [], rods: Array<[number, number]> = [];
  const far = (list: ReadonlyArray<[number, number]>, x: number, z: number, gap: number): boolean => list.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 > gap * gap);
  const promenade = new Set(['quay', 'pier', 'plaza', 'sidewalk', 'path', 'park', 'grass']);
  for (let z = 1; z < TILE_SIZE - 1; z++) for (let x = 1; x < TILE_SIZE - 1; x++) {
    const d = site.toSea(x, z);
    if (d < 0.8 || d > 6 || !promenade.has(site.ground(x, z))) continue;
    if (d < 1.6 && far(rods, x, z, 5)) {
      // A place without a rod is remembered as well, or every quay would be full.
      if (rng.chance(0.3)) {
        const [sx, sz] = site.seaward(x, z);
        p.place('@angler', x, z, directionToYaw(sx, sz), { wall: true, lane: 'back' });
      }
      rods.push([x, z]);
    } else if (d > 2.4 && d < 3.2 && far(seats, x, z, 13)) {
      const [sx, sz] = site.seaward(x, z);
      if (p.place('bench-shore', x, z, directionToYaw(sx, sz), { soft: true })) seats.push([x, z]);
    } else if (d > 3.6 && d < 4.6 && lit.clear(x, z, 23)) {
      const [sx, sz] = site.seaward(x, z);
      if (p.place('lamp-promenade', x, z, directionToYaw(sx, sz), { soft: true })) lit.add(x, z);
    }
  }
}
