import type { PhysicsService, Point3, SeatDef, Vec3, Vehicle } from '@contracts';
import { turn, upright, type Quat } from './quat.ts';

/** Height of the seat above the feet of the sitting figures in `@kit/person/motion`. */
const SEAT_HEIGHT = { car: 0.3, bike: 0.8, bicycle: 0.95 } as const;

/** Metres from the feet of a figure in a car to the top of its head (clips `sit-drive`, `sit-ride`), and roof lining with a finger of air. */
export const SITTING_TALL = 1.215, ROOF = 0.07;
/** Metres a figure may slide down in a low car; the dashboard hides its feet. */
const SLOUCH = 0.13;

/** Vehicle as the seats see it. */
export type Seated = Pick<Vehicle, 'def' | 'position' | 'yaw' | 'body'> & { readonly turn: Quat };

export const seatOf = (v: Pick<Vehicle, 'def'>, id: string): SeatDef | undefined => v.def.seats.find((s) => s.id === id);

function toWorld(v: Seated, x: number, y: number, z: number, out: Point3): Point3 {
  turn(v.turn, x, y, z, out);
  out.x += v.position.x;
  out.y += v.position.y;
  out.z += v.position.z;
  return out;
}

/**
 * Feet of the person on this seat. `stiff` = the figure cannot lean with the vehicle and always sits upright: then its hips stay on the
 * seat instead of its feet on the floor, and in a car on its roof it sits on the lining, not in the air above the wheels.
 */
export function seatPoint(v: Seated, seat: SeatDef, out: Point3, stiff = false): Point3 {
  const { kind } = v.def, drop = seat.pose === 'stand' ? 0 : kind === 'bike' ? SEAT_HEIGHT.bike : kind === 'bicycle' ? SEAT_HEIGHT.bicycle : SEAT_HEIGHT.car;
  let y = seat.position[1] - drop;
  // Behind a door there is a roof: in a flat sports car people sit lower than the clip was made for.
  if (kind === 'car' && seat.door && seat.pose !== 'stand') y = Math.max(y - SLOUCH, Math.min(y, v.def.dimensions.height - ROOF - SITTING_TALL));
  if (!stiff) return toWorld(v, seat.position[0], y, seat.position[2], out);
  if (kind === 'car' && upright(v.turn) < 0) return toWorld(v, seat.position[0], v.def.dimensions.height - ROOF, seat.position[2], out);
  const hips = Math.max(0, seat.position[1] - y);
  toWorld(v, seat.position[0], y + hips, seat.position[2], out);
  out.y -= hips;
  return out;
}

/** In front of the door, looking at the vehicle. */
export function doorPlace(v: Seated, seat: SeatDef): { position: Vec3; yaw: number } {
  const p = toWorld(v, ...seat.entry, { x: 0, y: 0, z: 0 });
  return { position: [p.x, p.y, p.z], yaw: v.yaw + (seat.entry[0] < seat.position[0] ? -Math.PI / 2 : Math.PI / 2) };
}

const BODY_RADIUS = 0.3;
/** Metres the ground beside the vehicle may be higher or lower than the wheels. */
const STEP = 1.3;
/** Metres of air under a vehicle from which getting out is a jump. */
const HIGH = 4;

/** Room for a standing person near this point? Gives back the ground there. `clear` = also away from the own bodywork. */
function freeSpot(physics: PhysicsService, v: Seated, x: number, y: number, z: number, clear: boolean): Vec3 | null {
  const ground = physics.raycast({ x, y: y + 1.5, z }, DOWN, 1.5 + STEP, { layers: SOLID, ignore: v.body });
  if (!ground || ground.normal[1] < 0.5) return null;
  const [, h] = ground.point;
  for (const up of [0.45, 1.35]) {
    for (const c of physics.overlapSphere({ x, y: h + up, z }, BODY_RADIUS, SOLID)) if (clear || c.parent()?.handle !== v.body.handle) return null;
  }
  // A thin wall between the seat and the spot.
  const dx = x - v.position.x, dz = z - v.position.z, d = Math.hypot(dx, dz);
  if (d > 0.1 && physics.raycast({ x: v.position.x, y: v.position.y + v.def.dimensions.height * 0.6, z: v.position.z }, { x: dx / d, y: 0, z: dz / d }, d, { layers: ['static', 'terrain', 'tunnel'], ignore: v.body })) return null;
  return [x, h, z];
}
const DOWN: Point3 = { x: 0, y: -1, z: 0 };
const SOLID = ['terrain', 'static', 'tunnel', 'vehicle', 'prop'] as const;

/** Where somebody can get out: own door, other side, further along both sides, behind, in front, into the air, on the roof. Null = locked in. */
export function exitSpot(physics: PhysicsService, v: Seated, seat: SeatDef): Vec3 | null {
  const { length, width, height } = v.def.dimensions, [ex, ey, ez] = seat.entry, p: Point3 = { x: 0, y: 0, z: 0 };
  const side = (x: number, z: number): Vec3 => [x, 0, z], wide = width / 2 + 0.6, own = Math.sign(ex || -1), long = length / 2 + 0.6;
  const tries: Vec3[] = [
    [ex, ey, ez], [-ex, ey, ez], side(own * wide, 0), side(own * wide, length * 0.35), side(-own * wide, length * 0.35), side(own * wide, -length * 0.35), side(-own * wide, -length * 0.35),
    side(0, long), side(0, -long), side(own * (wide + 0.9), ez), side(-own * (wide + 0.9), ez),
  ];
  // First where not even the own wing or wheel arch is in the way; the bodywork gives way when there is nothing better.
  for (const clear of [true, false]) for (const t of tries) {
    toWorld(v, ...t, p);
    const spot = freeSpot(physics, v, p.x, p.y, p.z, clear);
    if (spot) return spot;
  }
  // Nothing below, in a helicopter or over a cliff: a jump, clear of the hull and of what turns above it.
  const { x, y, z } = v.position;
  if (y > HIGH && !physics.raycast({ x, y: y + 0.5, z }, DOWN, HIGH + 0.5, { layers: SOLID, ignore: v.body })) {
    toWorld(v, own * (wide + 0.5), -0.6, ez, p);
    return [p.x, p.y, p.z];
  }
  // Boats at sea: over the side. The swimmer looks after itself.
  if (v.def.kind === 'boat') {
    toWorld(v, own * wide, 0, ez, p);
    return [p.x, Math.max(p.y - 0.6, 0), p.z];
  }
  // Between two lorries only the roof is left.
  turn(v.turn, 0, 1, 0, p);
  if (p.y < 0.6 || height > 2.4) return null;
  toWorld(v, 0, height + 0.02, 0, p);
  return physics.overlapSphere({ x: p.x, y: p.y + 1, z: p.z }, 0.6, ['static', 'terrain', 'tunnel']).length ? null : [p.x, p.y, p.z];
}
