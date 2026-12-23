import type { ColliderShape, Vec3 } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import type { RailDoor } from '@kit/rail/doors.ts';
import { Names } from '@kit/rail/names.ts';
import type { RailCar, RailVehicleDef } from '@kit/rail/set.ts';

export interface Leaf { node: string; slide: Vec3 }
export interface Doorway { side: 1 | -1; at: Vec3; leaves: Leaf[]; collider: ColliderShape }
export interface Place { position: Vec3; yaw: number; sits: boolean }

/** What people touch of one car, in the frame of its node: the front of the train is -Z also in a car that runs backwards. */
export interface Coach {
  car: RailCar;
  /** Points on the track before and behind the middle, metres towards the rear. */
  front: number;
  rear: number;
  colliders: readonly ColliderShape[];
  doors: readonly Doorway[];
  places: readonly Place[];
  driver: Place | null;
}

const known = new Map<string, readonly Coach[]>();

/** Built once per vehicle type, about 20 ms. */
export function coachesOf(def: RailVehicleDef): readonly Coach[] {
  let list = known.get(def.id);
  if (list) return list;
  const { cars } = def.consist, single = cars.length === 1;
  list = cars.map((car): Coach => {
    const k = car.turned ? -1 : 1, prefix = single ? '' : `${car.node}/`, flip = ([x, y, z]: Vec3): Vec3 => [x * k, y, z * k];
    const m = buildModel((b) => (car.turned ? b.at({ ry: Math.PI }, (t) => car.draw(t, new Names())) : car.draw(b, new Names())), { lod: 2 });
    const door = (d: RailDoor): Doorway => ({ side: (d.side * k) as 1 | -1, at: flip(d.at), leaves: d.leaves.map((l) => ({ node: prefix + l.node, slide: flip(l.slide) })), collider: { ...d.collider, center: flip((d.collider as { center: Vec3 }).center) } as ColliderShape });
    const places = m.anchors.filter((a) => /^(sit|stand)\./.test(a.name)).map((a): Place => ({ position: a.position, yaw: a.yaw, sits: a.name.startsWith('sit') }));
    const cab = m.anchors.find((a) => a.name === 'seat.driver'), [f, r] = car.turned ? [-car.pivots[1], -car.pivots[0]] : car.pivots;
    return { car, front: f, rear: r, colliders: m.colliders, doors: (car.doors ?? []).map(door), places, driver: cab ? { position: cab.position, yaw: cab.yaw, sits: true } : null };
  });
  known.set(def.id, list);
  return list;
}
