import type { GroundId, RoadEdge, RoadGraphService, TileMarks, Vec3 } from '@contracts';
import { clamp, hash2 } from '@core';
import { standOn, type Standing } from '@kit/vehicle/stand.ts';
import { MARK_KINDS } from '@kit/world/index.ts';

/** A place where a car stands. World metres; `yaw` as `rotation.y`. */
export interface Slot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Radians: nose up, right side down. Slope of the street, and the kerb under two of the wheels. */
  pitch: number;
  roll: number;
  /** Longest vehicle that fits. */
  room: number;
  kind: 'kerb' | 'bay' | 'taxi' | 'spot';
  /** 0..1, decides what stands here. */
  dice: number;
}

export interface Ground {
  at(x: number, z: number): GroundId;
  height(x: number, z: number, yMax: number): number;
}

/** Half a parked car with its mirrors, metres. */
const HALF = 0.93;
/** Metres of kerb for one car, and free metres before a junction. */
const PITCH_KERB = 5.1, CORNER = 6;
/** Share of the kerb that is taken where the district says 1. */
const FULL: Partial<Record<RoadEdge['class'], number>> = { residential: 0.72, living: 0.68, tertiary: 0.5, service: 0.35, secondary: 0.22 };
const FIRM = new Set<GroundId>(['road', 'road-cobble', 'sidewalk', 'parking', 'plaza', 'industrial']);
/** Axles and half the track of any car, metres. */
const AXLE = 1.3, TRACK = 0.74;
/** Further from the height of the street than this (m), or more tilted (rad), stands no car: a wall, a stair, another storey. */
const STEP = 0.9, TILT = 0.24;
const bed: Standing = { y: 0, pitch: 0, roll: 0 };

/** Four wheels on what is drawn there: slope, camber, the kerb under two of them. False = nobody parks like that. `y` = about the height of the street. */
function stands(ground: Ground, x: number, y: number, z: number, yaw: number): boolean {
  standOn((px, pz) => ground.height(px, pz, y + 1.2), x, z, yaw, -AXLE, AXLE, TRACK, bed);
  return Math.abs(bed.y - y) < STEP && Math.abs(bed.roll) < TILT && Math.abs(bed.pitch) < 0.4;
}

export type Avoid = ReadonlyArray<{ x: number; z: number; r: number }>;

/**
 * Kerb-side places along one street, both sides. Where the carriageway is too narrow the cars stand with two wheels on the
 * pavement, as everywhere in the city, but always so that the lanes stay free.
 */
export function kerbSlots(roads: RoadGraphService, edge: RoadEdge, ground: Ground, share: number, avoid: Avoid, out: Slot[]): void {
  const taken = (FULL[edge.class] ?? 0) * share;
  if (!taken || edge.bridge || edge.tunnel || edge.length < 18 || roads.isRoundabout(edge.id)) return;
  const lane = roads.laneWidth(edge.id), { lanesForward: f, lanesBackward: b } = edge, narrow = f > 0 && b > 0 && lane < 2.35, line = walker(edge.points);
  const quiet = hash2(edge.points[0][0], edge.points[0][2], 5) > 0.5 ? 1 : -1;
  for (const side of [1, -1] as const) {
    // In an alley only one side can be parked on.
    if ((narrow || (f + b === 1 && edge.width < 5)) && side !== quiet) continue;
    const middle = (b - f) / 2, outer = side === 1 ? (f ? middle + f - 0.5 : 0) : b ? middle - b + 0.5 : middle + 0.5, inner = narrow ? Math.max(1.45, edge.width / 2 - 0.08) : Math.abs(outer * lane) + 1.2;
    const right = side * (Math.max(inner, edge.width / 2 - 2 * HALF - 0.05) + HALF), away = Math.abs(right) + HALF - edge.width / 2;
    // More than a pavement's width off the road: no room here.
    if (away > 1.8) continue;
    for (let s = CORNER + hash2(edge.id, side, 3) * 3; s < edge.length - CORNER - PITCH_KERB; s += PITCH_KERB + hash2(edge.id, s, 9) * 0.5) {
      const p = line(s + PITCH_KERB / 2), x = p.x - p.tz * right, z = p.z + p.tx * right, dice = hash2(x, z, 11);
      // Gaps come in groups: garage doors, shop fronts.
      if (dice > taken * (0.75 + 0.5 * hash2(Math.floor(x / 24), Math.floor(z / 24), 7))) continue;
      if (avoid.some((a) => (a.x - x) ** 2 + (a.z - z) ** 2 < a.r * a.r) || !firm(roads, edge.id, Math.abs(right), ground, x, z, p.tx, p.tz)) continue;
      // Traffic on this side drives this way; one in twelve does not care.
      const along = side === 1 ? (f ? 1 : -1) : b ? -1 : 1, way = hash2(x, z, 13) < 0.08 ? -along : along, yaw = Math.atan2(-p.tx * way, -p.tz * way);
      if (stands(ground, x, p.y, z, yaw)) out.push({ x, y: bed.y, z, yaw, pitch: bed.pitch, roll: bed.roll, room: 4.75, kind: 'kerb', dice: hash2(x, z, 17) });
    }
  }
}

/** All six points of the car on hard ground. A paved yard behind a narrow pavement will do, unless another street, or the next bend of this one, runs through it. */
function firm(roads: RoadGraphService, edge: number, right: number, ground: Ground, x: number, z: number, tx: number, tz: number): boolean {
  let yard = false;
  for (const along of [-2.1, 0, 2.1]) for (const side of [-HALF, HALF]) {
    const id = ground.at(x + tx * along - tz * side, z + tz * along + tx * side);
    if (id === 'yard') yard = true;
    else if (!FIRM.has(id)) return false;
  }
  if (!yard) return true;
  const hit = roads.nearest(x, z, { mode: 'car', maxDistance: 8 });
  return hit?.edge.id === edge && Math.hypot(hit.point[0] - x, hit.point[2] - z) > right - 0.3;
}

/** Places between the painted lines of car parks. `ox`, `oz` = corner of the tile. */
export function baySlots(marks: TileMarks, ox: number, oz: number, ground: Ground, share: number, out: Slot[]): void {
  const PARKING = MARK_KINDS.indexOf('parking'), { kind, start, xz, count } = marks;
  for (let i = 0; i + 1 < count; i++) {
    if (kind[i] !== PARKING || kind[i + 1] !== PARKING) continue;
    const a = start[i] * 2, b = (start[i + 1] - 1) * 2, c = start[i + 1] * 2, d = (start[i + 2] - 1) * 2;
    const ax = xz[b] - xz[a], az = xz[b + 1] - xz[a + 1], bx = xz[d] - xz[c], bz = xz[d + 1] - xz[c + 1], long = Math.hypot(ax, az), across = Math.hypot(xz[c] - xz[a], xz[c + 1] - xz[a + 1]);
    if (long < 4 || long > 7 || across < 2.1 || across > 3.4 || (ax * bx + az * bz) / (long * Math.hypot(bx, bz) || 1) < 0.97) continue;
    const x = ox + (xz[a] + xz[b] + xz[c] + xz[d]) / 4, z = oz + (xz[a + 1] + xz[b + 1] + xz[c + 1] + xz[d + 1]) / 4;
    if (hash2(x, z, 21) > 0.62 * clamp(share, 0.4, 1.4)) continue;
    const flip = hash2(x, z, 23) < 0.7 ? 1 : -1, tx = (ax / long) * flip, tz = (az / long) * flip, yaw = Math.atan2(-tx, -tz);
    // Bays are painted on the terrain: a deck over them is a bridge or a roof.
    if (!stands(ground, x, ground.height(x, z, -Infinity), z, yaw) || !['parking', 'road', 'plaza'].includes(ground.at(x, z))) continue;
    out.push({ x, y: bed.y, z, yaw, pitch: bed.pitch, roll: bed.roll, room: long + 0.4, kind: 'bay', dice: hash2(x, z, 17) });
  }
}

/** Yellow cabs waiting one behind the other at the kerb near a rank. */
export function rankSlots(roads: RoadGraphService, x: number, z: number, ground: Ground, out: Slot[]): void {
  const hit = roads.nearest(x, z, { mode: 'car', maxDistance: 30 });
  if (!hit || hit.edge.bridge || hit.edge.length < 22) return;
  const { edge } = hit, line = walker(edge.points), along = hit.lane.direction === 1 ? hit.lane.s : edge.length - hit.lane.s, way = hit.lane.direction;
  const outer = (way === 1 ? edge.lanesForward : edge.lanesBackward) - 0.5 + ((edge.lanesBackward - edge.lanesForward) / 2) * way, right = (Math.max(outer * roads.laneWidth(edge.id) + 1.2, edge.width / 2 - 1.9) + HALF) * way;
  if (Math.abs(right) + HALF - edge.width / 2 > 2) return;
  const cars = 3 + Math.floor(hash2(x, z) * 3), first = clamp(along - (cars / 2) * 5.4, CORNER, Math.max(CORNER, edge.length - CORNER - cars * 5.4));
  for (let k = 0; k < cars; k++) {
    const s = first + (k + 0.5) * 5.4;
    if (s > edge.length - CORNER) break;
    const p = line(s), px = p.x - p.tz * right, pz = p.z + p.tx * right, yaw = Math.atan2(-p.tx * way, -p.tz * way);
    if (firm(roads, edge.id, Math.abs(right), ground, px, pz, p.tx, p.tz) && stands(ground, px, p.y, pz, yaw)) out.push({ x: px, y: bed.y, z: pz, yaw, pitch: bed.pitch, roll: bed.roll, room: 5, kind: 'taxi', dice: hash2(px, pz, 17) });
  }
}

/** Reads a polyline by its length; calls must not jump about for best speed. */
function walker(points: readonly Vec3[]): (s: number) => { x: number; y: number; z: number; tx: number; tz: number } {
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]));
  return (s) => {
    let i = 1;
    while (i < points.length - 1 && along[i] < s) i++;
    const a = points[i - 1], b = points[i], l = along[i] - along[i - 1] || 1, t = clamp((s - along[i - 1]) / l, 0, 1);
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, tx: (b[0] - a[0]) / l, tz: (b[2] - a[2]) / l };
  };
}
