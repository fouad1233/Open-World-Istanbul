import type { LocalText, Point3, RoadGraphService, Rng, Vec3, WorldService } from '@contracts';
import '@contracts/ext/roads.ts';

export interface RoadSpot { position: Vec3; yaw: number; edge: number }
const DRIVEN = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living', 'service']);

/** A lane at this distance on which one drives towards `at`. `hidden` refuses places the player looks at. */
export function laneTowards(roads: RoadGraphService, at: { x: number; z: number }, near: number, far: number, rng: Rng, hidden: (x: number, y: number, z: number) => boolean): RoadSpot | null {
  const ids = roads.edgesNear(at.x, at.z, far);
  for (let i = 0; i < 90 && ids.length; i++) {
    const e = roads.edge(ids[Math.floor(rng.next() * ids.length)]!);
    if (!DRIVEN.has(e.class) || e.tunnel || e.length < 9 || e.width < 4) continue;
    const s = e.length * rng.range(0.3, 0.7), ways = ([1, -1] as const).filter((d) => (d === 1 ? e.lanesForward : e.lanesBackward) > 0);
    let best: RoadSpot | null = null, turn = Infinity;
    for (const direction of ways) {
      const p = roads.sample({ edge: e.id, direction, lane: 0, s }), d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < near || d > far || hidden(p.x, p.y, p.z)) continue;
      const off = Math.atan2(p.x - at.x, p.z - at.z) - p.yaw, a = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      if (a < turn) [best, turn] = [{ position: [p.x, p.y, p.z], yaw: p.yaw, edge: e.id }, a];
    }
    if (best) return best;
  }
  return null;
}

export interface BlockSpot { x: number; y: number; z: number; yaw: number; width: number; edge: number }

/** Where a road block makes sense: straight on along the road the player drives, `metres` ahead. Null when the road ends. */
export function blockAhead(roads: RoadGraphService, at: { x: number; y: number; z: number }, heading: number, metres: number): BlockSpot | null {
  const hit = roads.nearest(at.x, at.z, { mode: 'car', maxDistance: 25, y: at.y });
  if (!hit) return null;
  const ahead = (edge: number, direction: 1 | -1, s: number): number => {
    const p = roads.sample({ edge, direction, lane: 0, s }), off = p.yaw - heading;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  };
  let edge = hit.edge.id, e = hit.edge, direction: 1 | -1 = ahead(edge, 1, hit.lane.direction === 1 ? hit.lane.s : e.length - hit.lane.s) < Math.PI / 2 ? 1 : -1;
  let s = hit.lane.direction === direction ? hit.lane.s : e.length - hit.lane.s, left = metres, yaw = heading;
  for (let i = 0; i < 40; i++) {
    if (s + left <= e.length) {
      // Not in the middle of a junction.
      const p = roads.sample({ edge, direction, lane: 0, s: Math.min(e.length - Math.min(8, e.length / 2), Math.max(Math.min(8, e.length / 2), s + left)) });
      const mid = middleOf(e.points, p.x, p.z);
      return e.tunnel || e.width < 4.5 ? null : { x: mid[0], y: p.y, z: mid[1], yaw: p.yaw, width: Math.min(e.width, 22), edge };
    }
    left -= e.length - s;
    yaw = roads.sample({ edge, direction, lane: 0, s: e.length }).yaw;
    let next: { edge: number; direction: 1 | -1 } | null = null, straight = 1.3;
    for (const x of roads.exits(direction === 1 ? e.to : e.from, 'car')) {
      if (x.edge === edge) continue;
      const p = roads.sample({ edge: x.edge, direction: x.direction, lane: 0, s: Math.min(6, roads.edge(x.edge).length / 2) }), off = p.yaw - yaw, a = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      if (a < straight) [next, straight] = [x, a];
    }
    if (!next) return null;
    ({ edge, direction } = next);
    e = roads.edge(edge);
    s = 0;
  }
  return null;
}

/** Closest point on the centreline. */
function middleOf(points: ReadonlyArray<Vec3>, x: number, z: number): [number, number] {
  let best: [number, number] = [x, z], least = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, , az] = points[i]!, [bx, , bz] = points[i + 1]!, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(px - x, pz - z);
    if (d < least) [best, least] = [[px, pz], d];
  }
  return best;
}

/** The end of a big bridge over water that is nearest to the player: closed at five stars. */
export function bridgeGate(roads: RoadGraphService, world: WorldService, at: Readonly<Point3>, reach: number): BlockSpot | null {
  let best: BlockSpot | null = null, least = Infinity;
  for (const id of roads.edgesNear(at.x, at.z, reach)) {
    const e = roads.edge(id);
    if (!e.bridge || e.length < 180 || !['motorway', 'trunk', 'primary'].includes(e.class)) continue;
    const m = e.points[Math.floor(e.points.length / 2)]!;
    if (!world.isWater(m[0], m[2])) continue;
    for (const s of [12, e.length - 12]) {
      const p = roads.sample({ edge: id, direction: 1, lane: 0, s }), d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < 90 || d >= least) continue;
      const [x, z] = middleOf(e.points, p.x, p.z);
      [best, least] = [{ x, y: p.y, z, yaw: p.yaw, width: Math.min(e.width, 22), edge: id }, d];
    }
  }
  return best;
}

/** Police headquarters for places where the map has no station loaded. */
const STATIONS: ReadonlyArray<readonly [lat: number, lon: number, name: string]> = [
  [41.0156, 28.9479, 'Vatan Emniyet'], [41.0366, 28.9797, 'Beyoğlu Karakolu'], [41.0083, 28.9716, 'Sultanahmet Karakolu'], [41.0427, 29.0049, 'Beşiktaş Karakolu'], [41.0602, 28.9876, 'Şişli Karakolu'],
  [40.9903, 29.0268, 'Kadıköy Karakolu'], [41.0259, 29.0152, 'Üsküdar Karakolu'], [41.0815, 29.0095, 'Levent Karakolu'], [41.1669, 29.0567, 'Sarıyer Karakolu'], [41.1216, 29.0997, 'Beykoz Karakolu'],
  [40.9811, 28.8724, 'Bakırköy Karakolu'], [41.0045, 28.7755, 'Küçükçekmece Karakolu'], [41.0252, 29.0951, 'Ümraniye Karakolu'], [40.8889, 29.1869, 'Kartal Karakolu'], [40.8774, 29.2352, 'Pendik Karakolu'], [40.8752, 29.1287, 'Büyükada Karakolu'],
];

export function nearestStation(world: WorldService, from: { x: number; z: number }): { x: number; z: number; name: LocalText } {
  let best = { x: from.x, z: from.z, name: { tr: 'Karakol', en: 'Police station' } }, least = Infinity;
  const offer = (x: number, z: number, name: string | undefined): void => {
    const d = Math.hypot(x - from.x, z - from.z);
    if (d < least && !world.isWater(x, z)) [best, least] = [{ x, z, name: name ? { tr: name, en: name } : best.name }, d];
  };
  for (const p of world.poisNear(from.x, from.z, 1500, ['amenity.police'])) offer(p.x - Math.sin(p.yaw) * 4, p.z - Math.cos(p.yaw) * 4, p.name);
  if (least === Infinity) for (const [lat, lon, name] of STATIONS) {
    const { x, z } = world.toLocal([lat, lon]);
    offer(x, z, name);
  }
  return best;
}

/** Ground under a free place near a point: no wall, no water, not on the bridge above it. */
export function openPlace(world: WorldService, x: number, z: number, reach = 60): Vec3 {
  for (let r = 0; r <= reach; r += 3) {
    const n = Math.max(1, Math.round(r * 1.2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (!world.isInsideBuilding(px, pz) && !world.isWater(px, pz)) return [px, world.surfaceHeight(px, pz, world.groundHeight(px, pz) + 2), pz];
    }
  }
  return [x, world.surfaceHeight(x, z, world.groundHeight(x, z) + 2), z];
}
