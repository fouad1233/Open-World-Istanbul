import { directionToYaw } from '@core';
import { MARK_KINDS, ROAD_FLAGS } from '@kit/world/index.ts';
import { plate, signal } from '../shapes/kinds.ts';
import type { Street } from './lines.ts';
import type { Planner } from './planner.ts';

interface Arm {
  street: Street;
  /** True when the street ends here, false when it starts here. */
  end: boolean;
  /** Unit vector away from the junction. */
  dx: number;
  dz: number;
}

interface Junction { x: number; z: number; lights: boolean; arms: Arm[] }

/** Junctions of the tile and a little beyond, by node number. */
export function junctions({ streets, input: { streets: s } }: Planner): Map<number, Junction> {
  const out = new Map<number, Junction>();
  for (const street of streets) if (!street.hidden) for (const end of [false, true]) {
    const node = (end ? s.to : s.from)[street.index]!, p = street.at(end ? street.length : 0), sign = end ? -1 : 1;
    let j = out.get(node);
    if (!j) out.set(node, (j = { x: p.x, z: p.z, lights: (s.signals[street.index]! & (end ? 2 : 1)) > 0, arms: [] }));
    j.arms.push({ street, end, dx: p.dx * sign, dz: p.dz * sign });
  }
  return out;
}

const forCars = (street: Street): boolean => (street.flags & ROAD_FLAGS.cars) > 0;

/** A light on the right of every approach that is not a piece inside the junction itself. */
export function trafficLights(p: Planner, all: ReadonlyMap<number, Junction>): void {
  const { posts, streets: { id } } = p.input, { tile } = p.site;
  if (posts) {
    for (const { edge, direction, x, z, yaw, lanes } of posts) {
      const street = p.streets[id.indexOf(edge)], lx = x - tile.x, lz = z - tile.z;
      if (street && (p.around(signal(lanes > 2 ? 'arm' : 'light'), lx, lz, yaw, 2.5, { soft: true }) || p.around(signal('light'), lx, lz, yaw, 2.5, { soft: true, lane: 'none' }))) p.signal(street, direction > 0, false);
    }
    return;
  }
  for (const j of all.values()) {
    if (!j.lights) continue;
    for (const { street, end, dx, dz } of j.arms) {
      const lanes = street.lanes[end ? 0 : 1];
      if (!lanes || !forCars(street) || street.length < 14 || street.bridge) continue;
      const across = Math.max(2.5, ...j.arms.filter((a) => a.street !== street && forCars(a.street)).map((a) => a.street.half)), back = Math.min(street.length * 0.5, across + 2.5);
      const at = street.at(end ? street.length - back : back), drive = end ? 1 : -1, tx = at.dx * drive, tz = at.dz * drive;
      const kind = signal(street.half > 4.4 ? 'arm' : 'light'), yaw = directionToYaw(dx, dz);
      const ok = p.slide(kind, at.x, at.z, -tz, tx, street.half, street.half + 3.5, yaw, { soft: true, lane: 'any' }) || p.slide(signal('light'), at.x, at.z, tz, -tx, street.half, street.half + 3, yaw, { soft: true, lane: 'none' });
      if (ok) p.signal(street, end, false);
    }
  }
}

/** Both ends of a zebra: walking lights near traffic lights, else the blue sign for the cars that come from the left. */
export function crossings(p: Planner, all: ReadonlyMap<number, Junction>): void {
  const { marks } = p.site.tile, zebra = MARK_KINDS.indexOf('zebra'), lit = [...all.values()].filter((j) => j.lights);
  for (let m = 0; m < marks.count; m++) {
    if (marks.kind[m] !== zebra) continue;
    const a = marks.start[m]! * 2, b = marks.start[m + 1]! * 2 - 2, ends = [[marks.xz[a]!, marks.xz[a + 1]!], [marks.xz[b]!, marks.xz[b + 1]!]] as const;
    const length = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]), mx = (ends[0][0] + ends[1][0]) / 2, mz = (ends[0][1] + ends[1][1]) / 2;
    if (length < 3) continue;
    const junction = lit.find((j) => Math.hypot(j.x - mx, j.z - mz) < 26), side = marks.width[m]! / 2 + 0.5;
    // The road that is crossed is the arm that points most directly to the zebra.
    const arm = junction?.arms.filter((r) => forCars(r.street)).sort((u, v) => away(u, junction, mx, mz) - away(v, junction, mx, mz))[0];
    for (const [i, [x, z]] of ends.entries()) {
      const [ox, oz] = ends[1 - i]!, wx = (x - ox) / length, wz = (z - oz) / length, tx = wz, tz = -wx, px = x - tx * side, pz = z - tz * side;
      if (arm) {
        if (p.slide(signal('walk'), px, pz, wx, wz, 0, 2.5, directionToYaw(-wx, -wz), { soft: true })) p.signal(arm.street, arm.end, true);
      } else p.slide('sign-crossing', px, pz, wx, wz, 0, 2.5, directionToYaw(-tx, -tz), { soft: true });
    }
  }
}

const away = (arm: Arm, j: Junction, x: number, z: number): number => -((x - j.x) * arm.dx + (z - j.z) * arm.dz);

/** The municipal name plate at the corner: on the first house, or on a post. */
export function namePlates(p: Planner, all: ReadonlyMap<number, Junction>): void {
  const seen = new Map<string, Array<[number, number]>>();
  for (const j of all.values()) {
    if (!p.site.inside(j.x, j.z)) continue;
    const names = new Set(j.arms.map((a) => a.street.name).filter(Boolean));
    if (j.arms.length < 3 || names.size < 1) continue;
    for (const { street, end, dx, dz } of j.arms) {
      const { name, half, length } = street, at = seen.get(name) ?? [];
      if (!name || !names.delete(name) || length < 16 || street.cls === 'motorway' || at.some(([x, z]) => Math.hypot(x - j.x, z - j.z) < 70)) continue;
      const lines = [name.toLocaleUpperCase('tr'), p.area(j.x, j.z).municipality.toLocaleUpperCase('tr')], q = street.at(end ? length - 7 : 7), side = street.index % 2 ? 1 : -1;
      let done = false;
      for (const s of [side, -side]) {
        const nx = -dz * s, nz = dx * s, w = p.walls.near(q.x + nx * half, q.z + nz * half, 6, 0.9, (l) => l.nx * nx + l.nz * nz < -0.6);
        if (w && !done) done = p.hang(plate(lines[0]!, false), w.x, w.z, w.wall.nx, w.wall.nz, lines);
      }
      if (!done && street.cls !== 'service') done = p.slide(plate(lines[0]!, true), q.x, q.z, -dz * side, dx * side, half, half + 2, directionToYaw(dx, dz), { soft: true, lines });
      if (done) seen.set(name, [...at, [j.x, j.z]]);
    }
  }
}
