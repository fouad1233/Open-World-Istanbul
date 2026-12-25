/** Measures the free space around the seats in the finished model. Runs in the worker that builds it. */
import type { ModelData, VehicleDef, Vec3 } from '@contracts';
import type { SeatRoom } from '@contracts/ext/vehicles.ts';
import { point, type Mat } from '@kit/model/matrix.ts';

export const ROOF_FROM = -0.6, FRONT_FROM = -0.6, STEP = 0.1;
/** What is lower than this over the seat is a backrest or a head restraint, not a roof. */
const BACKREST = 0.7;
/** Beside the head restraint, a little wider than a head. */
const HEAD_X = 0.16, FEET_X = [-0.18, -0.1, 0.1, 0.18];

/** Triangles of the bodywork without the steering wheel, with the road wheels, 9 numbers each; `clear` = glass. */
interface Walls { at: number[]; clear: boolean[] }

export function seatRooms(def: VehicleDef, data: ModelData, rest: ReadonlyMap<string, Mat>): SeatRoom[] {
  const walls: Walls = { at: [], clear: [] }, wheels: NonNullable<SeatRoom['wheel']>[] = [];
  for (const n of data.nodes) {
    const m = rest.get(n.name)!;
    if (n.name === 'steering') wheels.push(wheelOf(n.meshes, m));
    else for (const [look, { positions: p, indices }] of Object.entries(n.meshes)) for (let i = 0; i < indices.length; i += 3) {
      for (let k = 0; k < 3; k++) walls.at.push(...point(m, p[indices[i + k]! * 3]!, p[indices[i + k]! * 3 + 1]!, p[indices[i + k]! * 3 + 2]!));
      walls.clear.push(look === 'glass');
    }
  }
  return def.seats.map((s) => {
    const w = s.role === 'driver' ? wheels.find((h) => Math.hypot(h.at[0] - s.position[0], h.at[1] - s.position[1], h.at[2] - s.position[2]) < 1.3) : undefined;
    const room = roomOf(walls, s.position, s.pose === 'stand', w ? { ...w, at: [w.at[0] - s.position[0], w.at[1] - s.position[1], w.at[2] - s.position[2]] } : null);
    return def.kind === 'helicopter' && s.role === 'driver' && !w && s.pose !== 'stand' && room.roof.some((y) => y < 2) ? { ...room, stick: true } : room;
  });
}

function wheelOf(meshes: ModelData['nodes'][number]['meshes'], m: Mat): NonNullable<SeatRoom['wheel']> {
  let radius = 0;
  for (const { positions: p } of Object.values(meshes)) for (let i = 0; i < p.length; i += 3) radius = Math.max(radius, Math.abs(p[i]!));
  const at = point(m, 0, 0, 0), up = point(m, 0, 1, 0);
  return { at: [at[0], at[1], at[2]], up: [up[0] - at[0], up[1] - at[1], up[2] - at[2]], radius: Math.min(0.32, Math.max(0.1, radius - 0.015)) };
}

function roomOf(walls: Walls, seat: Vec3, stands: boolean, wheel: SeatRoom['wheel']): SeatRoom {
  // Only what is near counts; a bus has forty thousand triangles and fifty seats.
  const near: number[] = [], clear: boolean[] = [], { at: T } = walls, lo = [-0.6, stands ? 1 : -0.75, -1.3], hi = [0.6, stands ? 2.6 : 1.6, 0.85];
  for (let t = 0; t < T.length; t += 9) {
    let away = false;
    for (let k = 0; k < 3 && !away; k++) {
      const a = T[t + k]! - seat[k]!, b = T[t + 3 + k]! - seat[k]!, c = T[t + 6 + k]! - seat[k]!;
      away = Math.min(a, b, c) > hi[k]! || Math.max(a, b, c) < lo[k]!;
    }
    if (away) continue;
    for (let k = 0; k < 9; k++) near.push(T[t + k]! - seat[k % 3]!);
    clear.push(walls.clear[t / 9]!);
  }
  const base = stands ? 1.4 : 0.4, roof: number[] = [], front: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const z = ROOF_FROM + i * STEP;
    let low = 9;
    for (const x of z < 0.2 ? [-0.12, 0, 0.12] : [-HEAD_X, HEAD_X]) low = Math.min(low, along(near, clear, 1, x, z, base, stands ? base : BACKREST));
    roof.push(low);
  }
  if (stands) return { roof, floor: null, front, sides: [9, 9], shoulders: [9, 9], wheel };
  let floor = -9;
  // The cushion ends 37 cm in front of the hips.
  for (const x of FEET_X) for (const z of [-0.42, -0.5]) floor = Math.max(floor, -along(near, clear, -1, x, z, 0.05, 0.05));
  for (let i = 0; i <= 14; i++) {
    let first = -9;
    for (const x of FEET_X) first = Math.max(first, ahead(near, x, FRONT_FROM + i * STEP + 0.001, -0.4));
    front.push(first);
  }
  const sides: [number, number] = [9, 9], shoulders: [number, number] = [9, 9];
  for (const y of [0.18, 0.28, 0.45, 0.55]) for (const z of [-0.2, -0.1, 0]) for (let t = 0; t < near.length; t += 9) {
    const x = plane(near, t, 2, 1, 0, z, y);
    // Nearer than this are the cheeks of the seat.
    const high = y > 0.4, list = high ? shoulders : sides;
    if (x !== null && Math.abs(x) > (high ? 0.19 : 0.27)) list[x < 0 ? 0 : 1] = Math.min(list[x < 0 ? 0 : 1], Math.abs(x));
  }
  return { roof, floor: floor < -0.75 ? null : floor, front, sides, shoulders, wheel };
}

/** Straight up (`way` 1) or down (-1) from height `from`: height of the first surface times `way`; solid ones count from `solid` on. 9 = none. */
function along(T: readonly number[], clear: readonly boolean[], way: 1 | -1, x: number, z: number, from: number, solid: number): number {
  let first = 9;
  for (let t = 0; t < T.length; t += 9) {
    const h = plane(T, t, 0, 2, 1, x, z);
    if (h === null) continue;
    const y = h * way, start = way > 0 ? (clear[t / 9] ? from : solid) : -from;
    if (y > start && y < first) first = y;
  }
  return first;
}

/** z of the first surface in front of `from`, -9 = none. */
function ahead(T: readonly number[], x: number, y: number, from: number): number {
  let first = -9;
  for (let t = 0; t < T.length; t += 9) {
    const z = plane(T, t, 0, 1, 2, x, y);
    if (z !== null && z < from && z > first) first = z;
  }
  return first;
}

/** Third coordinate of the triangle at (a, b) of the two others; null = beside it. */
function plane(T: readonly number[], t: number, i: number, j: number, k: number, a: number, b: number): number | null {
  const x0 = T[t + i]! - a, x1 = T[t + 3 + i]! - a, x2 = T[t + 6 + i]! - a;
  if ((x0 > 0 && x1 > 0 && x2 > 0) || (x0 < 0 && x1 < 0 && x2 < 0)) return null;
  const y0 = T[t + j]! - b, y1 = T[t + 3 + j]! - b, y2 = T[t + 6 + j]! - b, u = x1 * y2 - x2 * y1, v = x2 * y0 - x0 * y2, w = x0 * y1 - x1 * y0;
  if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) return null;
  const sum = u + v + w;
  return Math.abs(sum) < 1e-9 ? null : (T[t + k]! * u + T[t + 3 + k]! * v + T[t + 6 + k]! * w) / sum;
}
