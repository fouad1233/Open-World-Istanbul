import type { RoadClass, TileBuildings, TileData } from '@contracts';
import type { TileStreets } from '@contracts/ext/street-props.ts';
import { BUILDING_KINDS, EDGE, ROAD_CLASSES, ROAD_FLAGS } from '@kit/world/index.ts';

export interface OnLine {
  x: number;
  z: number;
  y: number;
  /** Unit vector along the street, from -> to. */
  dx: number;
  dz: number;
}

/** One road of the tile with its middle line in tile-local metres. */
export class Street {
  readonly index: number;
  readonly cls: RoadClass;
  readonly name: string;
  readonly half: number;
  readonly length: number;
  readonly flags: number;
  readonly lanes: readonly [forward: number, backward: number];
  readonly #s: TileStreets;
  readonly #x: number;
  readonly #z: number;

  constructor(s: TileStreets, index: number, x: number, z: number) {
    this.#s = s;
    this.#x = x;
    this.#z = z;
    this.index = index;
    this.cls = ROAD_CLASSES[s.class[index]!]!;
    this.name = s.names[index] ?? '';
    this.half = s.width[index]! / 2;
    this.flags = s.flags[index]!;
    this.lanes = [s.lanesForward[index]!, s.lanesBackward[index]!];
    this.length = edgeLength(s, index);
  }

  get hidden(): boolean {
    return (this.flags & (ROAD_FLAGS.tunnel | ROAD_FLAGS.inside)) !== 0;
  }

  get bridge(): boolean {
    return (this.flags & ROAD_FLAGS.bridge) !== 0;
  }

  at(distance: number): OnLine {
    const p = edgePoint(this.#s, this.index, distance);
    p.x -= this.#x;
    p.z -= this.#z;
    return p;
  }
}

function edgeLength({ start, xz }: TileStreets, e: number): number {
  let l = 0;
  for (let p = start[e]!; p + 1 < start[e + 1]!; p++) l += Math.hypot(xz[p * 2 + 2]! - xz[p * 2]!, xz[p * 2 + 3]! - xz[p * 2 + 1]!);
  return l;
}

/** Point of an edge, world metres. */
function edgePoint({ start, xz, y }: TileStreets, e: number, distance: number): OnLine {
  const last = start[e + 1]! - 2;
  let left = distance;
  for (let p = start[e]!; ; p++) {
    const ax = xz[p * 2]!, az = xz[p * 2 + 1]!, vx = xz[p * 2 + 2]! - ax, vz = xz[p * 2 + 3]! - az, l = Math.hypot(vx, vz) || 1e-6;
    if (left <= l || p >= last) return { x: ax + (vx * left) / l, z: az + (vz * left) / l, y: y[p]! + ((y[p + 1]! - y[p]!) * left) / l, dx: vx / l, dz: vz / l };
    left -= l;
  }
}

/** Where the lamps of a road stand; the planner and the picture of the distant city use the same rows. */
export interface LampRow {
  spacing: number;
  /** One side, both sides in turn, or a pair at every place. */
  sides: 'one' | 'zigzag' | 'pair';
  height: number;
  strong: boolean;
}

export const LAMP_ROWS: Partial<Record<RoadClass, LampRow>> = {
  motorway: { spacing: 38, sides: 'one', height: 12, strong: true },
  trunk: { spacing: 36, sides: 'one', height: 12, strong: true },
  primary: { spacing: 32, sides: 'zigzag', height: 9.6, strong: true },
  secondary: { spacing: 30, sides: 'zigzag', height: 9.6, strong: true },
  tertiary: { spacing: 28, sides: 'one', height: 7.5, strong: false },
  residential: { spacing: 27, sides: 'one', height: 7.5, strong: false },
  living: { spacing: 24, sides: 'one', height: 4.3, strong: false },
  busway: { spacing: 36, sides: 'one', height: 7.5, strong: false },
  service: { spacing: 42, sides: 'one', height: 7.5, strong: false },
  pedestrian: { spacing: 22, sides: 'zigzag', height: 5.2, strong: false },
};

export interface LampPlace extends OnLine {
  /** 1 = right of the direction from -> to. */
  side: 1 | -1;
  /** Position in the row. */
  n: number;
}

/** Lamp places of an edge; the points lie on its middle line, in world metres. */
export function lampPlaces(s: TileStreets, e: number): { row: LampRow; places: LampPlace[] } | null {
  const row = LAMP_ROWS[ROAD_CLASSES[s.class[e]!]!];
  if (!row || s.flags[e]! & (ROAD_FLAGS.tunnel | ROAD_FLAGS.inside)) return null;
  const length = edgeLength(s, e), count = Math.round(length / row.spacing);
  if (!count) return null;
  const step = length / count, first: 1 | -1 = s.id[e]! % 2 && s.lanesBackward[e]! ? -1 : 1, places: LampPlace[] = [];
  for (let n = 0; n < count; n++) {
    const p = edgePoint(s, e, (n + 0.5) * step);
    if (row.sides !== 'zigzag' || n % 2 === 0) places.push({ ...p, side: first, n });
    if (row.sides === 'pair' || (row.sides === 'zigzag' && n % 2)) places.push({ ...p, side: -first as 1 | -1, n });
  }
  return { row, places };
}

/** Outer wall that looks at a street. */
export interface Wall {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Outwards. */
  nx: number;
  nz: number;
  length: number;
  building: number;
  shops: boolean;
  door: boolean;
}

const GRID = 16;

/** Street fronts of a tile, for things that hang on them or lean against them. */
export class Walls {
  readonly doors: Array<[number, number]> = [];
  readonly #cells = new Map<number, Wall[]>();
  readonly #buildings: TileBuildings;

  constructor({ buildings: b }: TileData) {
    this.#buildings = b;
    const canopy = BUILDING_KINDS.indexOf('roof');
    for (let p = 0; p < b.count; p++) {
      if (b.kind[p] === canopy || b.minHeight[p]! > 1 || Math.max(b.height[p]!, b.estimate[p]!) < 3.6) continue;
      const v0 = b.ringStart[b.polyStart[p]!]!, v1 = b.ringStart[b.polyStart[p]! + 1]!;
      for (let v = v0; v < v1; v++) {
        const flags = b.edges[v]!;
        if (!(flags & (EDGE.street | EDGE.door)) || flags & EDGE.party) continue;
        const w = v + 1 < v1 ? v + 1 : v0, [ax, az, bx, bz] = [b.xz[v * 2]!, b.xz[v * 2 + 1]!, b.xz[w * 2]!, b.xz[w * 2 + 1]!], length = Math.hypot(bx - ax, bz - az);
        if (length < 0.6) continue;
        const wall: Wall = { ax, az, bx, bz, nx: -(bz - az) / length, nz: (bx - ax) / length, length, building: p, shops: (flags & EDGE.shops) > 0, door: (flags & EDGE.door) > 0 };
        if (wall.door) this.doors.push([(ax + bx) / 2 + wall.nx * 0.9, (az + bz) / 2 + wall.nz * 0.9]);
        for (let j = Math.floor(Math.min(az, bz) / GRID); j <= Math.floor(Math.max(az, bz) / GRID); j++) for (let i = Math.floor(Math.min(ax, bx) / GRID); i <= Math.floor(Math.max(ax, bx) / GRID); i++) {
          const key = j * 1000 + i, list = this.#cells.get(key);
          if (list) list.push(wall);
          else this.#cells.set(key, [wall]);
        }
      }
    }
  }

  /** Municipality is known by the neighbourhood of the nearest building. */
  neighbourhood(building: number): number {
    return this.#buildings.neighbourhood[building]!;
  }

  /** Nearest point on a street front, `inset` metres away from its corners. */
  near(x: number, z: number, max: number, inset = 0.3, filter?: (w: Wall) => boolean): { x: number; z: number; wall: Wall; distance: number } | null {
    let best: { x: number; z: number; wall: Wall; distance: number } | null = null, limit = max;
    for (let j = Math.floor((z - max) / GRID); j <= Math.floor((z + max) / GRID); j++) for (let i = Math.floor((x - max) / GRID); i <= Math.floor((x + max) / GRID); i++) {
      for (const w of this.#cells.get(j * 1000 + i) ?? []) {
        if (w.length < 2 * inset || (filter && !filter(w))) continue;
        const t = Math.min(w.length - inset, Math.max(inset, ((x - w.ax) * (w.bx - w.ax) + (z - w.az) * (w.bz - w.az)) / w.length));
        const px = w.ax + ((w.bx - w.ax) * t) / w.length, pz = w.az + ((w.bz - w.az) * t) / w.length, d = Math.hypot(px - x, pz - z);
        if (d < limit) {
          limit = d;
          best = { x: px, z: pz, wall: w, distance: d };
        }
      }
    }
    return best;
  }
}
