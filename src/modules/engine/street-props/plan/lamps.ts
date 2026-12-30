import { directionToYaw, SpatialHash } from '@core';
import { lampPlaces, type Street } from './lines.ts';
import type { Planner } from './planner.ts';
import { LANE_LAMP, OLD_LAMP, WALL_LAMP, type Quarter } from './rules.ts';

/** Remembers where light is, so that two streets that meet do not light the corner twice. */
export class LampMap {
  readonly #hash = new SpatialHash<{ x: number; z: number }>(16);

  clear(x: number, z: number, gap: number): boolean {
    let free = true;
    this.#hash.forEachNear(x, z, gap, (p) => {
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < gap * gap) free = false;
    });
    return free;
  }

  add(x: number, z: number): void {
    this.#hash.move({ x, z }, x, z);
  }
}

const FAST = new Set(['motorway', 'trunk']);

/** Rows of lamps along all roads: on the pavement, on the median, on bridges, and on the houses where the lane has no room. */
export function lamps(p: Planner, lit: LampMap): void {
  const { site } = p, { x: ox, z: oz } = site.tile;
  for (const street of p.streets) {
    const row = lampPlaces(p.input.streets, street.index);
    if (!row) continue;
    const { spacing } = row.row, { half, cls } = street, fast = FAST.has(cls), wide = fast || cls === 'primary';
    for (const place of row.places) {
      const x = place.x - ox, z = place.z - oz;
      if (x < -20 || z < -20 || x > 532 || z > 532) continue;
      const nx = -place.dz * place.side, nz = place.dx * place.side, yaw = directionToYaw(-nx, -nz);
      if (street.bridge) {
        const lx = x + nx * (half + 0.35), lz = z + nz * (half + 0.35);
        if (onDeck(p, lx, lz) && lit.clear(lx, lz, spacing * 0.5)) {
          p.onDeck(wide ? 'lamp-road' : '@lamp-street', lx, place.y + 0.05, lz, yaw);
          lit.add(lx, lz);
        }
        continue;
      }
      if (!site.inside(x, z) || !lit.clear(x, z, spacing * 0.45)) continue;
      const { quarter } = p.area(x, z), before = p.props.length;
      row: {
        // The strip between two carriageways carries one lamp for both.
        if (wide && !street.lanes[1] && p.slide('lamp-road-double', x, z, place.dz, -place.dx, half, half + 3, yaw, { soft: true, lane: 'none' })) break row;
        // Medians of motorways are narrow and carry a barrier; the posts stand in its line.
        if (fast && !street.lanes[1] && p.post('lamp-road-double', x, z, place.dz, -place.dx, half, half + 4, yaw)) break row;
        const kind = site.campus(x, z) && !FAST.has(cls) ? 'lamp-campus' : lampFor(street, quarter, site.toSea(x, z)), foot = cls === 'pedestrian', from = foot ? Math.max(1.4, half - 1.6) : half, to = foot ? half + 2 : half + 2.2;
        const onWall = (): boolean => {
          const w = p.walls.near(x + nx * half, z + nz * half, foot ? 4 : 5);
          return !!w && w.distance > 0.2 && p.hang(WALL_LAMP[quarter], w.x, w.z, w.wall.nx, w.wall.nz);
        };
        // Lanes of the old town are lit from the houses.
        if (half < 2.7 && !foot && (quarter === 'ottoman' || quarter === 'levantine') && (place.n + street.index) % 5 < 3 && onWall()) break row;
        if (p.slide(kind, x, z, nx, nz, from, to, yaw, { lane: fast ? 'none' : 'any', soft: fast })) break row;
        if (p.slide(kind, x, z, -nx, -nz, from, to, directionToYaw(nx, nz), { lane: fast ? 'none' : 'any', soft: fast })) break row;
        if (onWall()) break row;
        if (!foot && p.slide(kind, x, z, nx, nz, from, to, yaw, { soft: true, lane: 'none' })) break row;
        if (fast && !p.post(kind, x, z, nx, nz, half, half + 4, yaw)) p.post(kind, x, z, -nx, -nz, half, half + 4, directionToYaw(nx, nz));
      }
      if (p.props.length > before) {
        const at = p.props.at(-1)!;
        lit.add(at.x, at.z);
      }
    }
  }
}

function lampFor({ cls, half }: Street, quarter: Quarter, sea: number): string {
  if (FAST.has(cls)) return 'lamp-road';
  if (cls === 'pedestrian') return sea < 30 ? 'lamp-promenade' : OLD_LAMP[quarter];
  if (cls === 'primary' || cls === 'secondary') return half > 4 || quarter === 'modern' || quarter === 'dense' ? 'lamp-boulevard' : OLD_LAMP[quarter];
  return sea < 25 && cls !== 'service' ? 'lamp-promenade' : LANE_LAMP[quarter];
}

/** Bridges of landmarks are missing in the tile and light themselves. */
function onDeck({ site: { tile } }: Planner, x: number, z: number): boolean {
  for (const { kind, positions: p, indices: t } of tile.decks) {
    if (kind !== 'bridge') continue;
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i]! * 3, b = t[i + 1]! * 3, c = t[i + 2]! * 3;
      const s1 = turn(p, a, b, x, z), s2 = turn(p, b, c, x, z), s3 = turn(p, c, a, x, z);
      if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
    }
  }
  return false;
}

const turn = (p: Float32Array, a: number, b: number, x: number, z: number): number => (p[b]! - p[a]!) * (z - p[a + 2]!) - (p[b + 2]! - p[a + 2]!) * (x - p[a]!);
