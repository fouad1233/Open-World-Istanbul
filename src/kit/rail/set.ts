import type { ColliderShape, ModelBuilderApi, ModelData, RailPhysics, SeatDef, Vec3, VehicleDef, VehicleManifest, VehicleSound } from '@contracts';
import { buildModel } from '../model/index.ts';
import type { RailDoor } from './doors.ts';
import { Names } from './names.ts';

/** One car as a type file describes it. It is drawn around its own middle, front to -Z, rail head at y = 0. */
export interface CarKind {
  /** Over the couplers or to the middle of the bellows. */
  length: number;
  draw: (b: ModelBuilderApi, names: Names) => void;
  /** Doorways in the frame of the car, for node names without a prefix. */
  doors?: readonly RailDoor[];
  /** Points that stay on the track: bogie centres, or the ends of a tram section that hangs between its neighbours. */
  pivots: readonly [front: number, rear: number];
  /** Identical kinds share this name, so the game needs one model for all of them. */
  kind: string;
}

export interface RailCar extends CarKind {
  /** Middle of the car in the straight train. */
  z: number;
  /** Runs backwards: the driving trailer at the other end. */
  turned: boolean;
  /** Node of the whole car in the model of the train. */
  node: string;
}

/** A train standing straight, front to -Z, centred. */
export interface RailSet {
  id: string;
  cars: readonly RailCar[];
  length: number;
}

/** Couples cars into a train. `turned` cars run backwards. */
export function couple(id: string, cars: ReadonlyArray<CarKind | { car: CarKind; turned: true }>): RailSet {
  const list = cars.map((c) => ('car' in c ? { ...c.car, turned: true } : { ...c, turned: false }));
  const length = list.reduce((s, c) => s + c.length, 0);
  let front = -length / 2;
  return {
    id, length, cars: list.map((c, i) => {
      const z = front + c.length / 2;
      front += c.length;
      return { ...c, z, node: `car.${i + 1}` };
    }),
  };
}

/** The whole train as one model: a node `car.N` per car, its doors `car.N/door.r1.a` and so on inside. */
export function drawSet(b: ModelBuilderApi, set: RailSet): void {
  const names = new Names();
  if (set.cars.length === 1) return set.cars[0]!.draw(b, names);
  for (const c of set.cars) {
    b.node(c.node, [0, 0, c.z], (n) => {
      if (c.turned) n.at({ ry: Math.PI }, (t) => c.draw(t, names.car(`${c.node}/`)));
      else c.draw(n, names.car(`${c.node}/`));
    });
  }
}

/** Doorways of the train in its own frame, with the full node names. Slides stay in the frame of the car. */
export function setDoors(set: RailSet): RailDoor[] {
  const one = set.cars.length === 1;
  return set.cars.flatMap((c) => (c.doors ?? []).map((d): RailDoor => {
    const k = c.turned ? -1 : 1, move = (p: Vec3): Vec3 => [p[0] * k, p[1], p[2] * k + (one ? 0 : c.z)], prefix = one ? '' : `${c.node}/`;
    return { ...d, name: prefix + d.name, side: (d.side * k) as 1 | -1, at: move(d.at), leaves: d.leaves.map((l) => ({ ...l, node: prefix + l.node })), collider: { ...d.collider, center: move(d.collider.center) } };
  }));
}

/** Where a car sits on a curved track: `at(s)` gives the rail head `s` metres behind the middle of the train. */
export function carOnTrack(car: RailCar, at: (s: number) => Vec3): { position: Vec3; yaw: number; pitch: number } {
  const [f, r] = car.turned ? [-car.pivots[1], -car.pivots[0]] : car.pivots, a = at(car.z + f), c = at(car.z + r);
  const d: Vec3 = [a[0] - c[0], a[1] - c[1], a[2] - c[2]], flat = Math.hypot(d[0], d[2]), k = (0 - f) / (r - f);
  return { position: [a[0] - d[0] * k, a[1] - d[1] * k, a[2] - d[2] * k], yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], flat) };
}

const cheap = new Map<string, ModelData>();
/** The far model still reports what people walk on, bump into and sit on. */
const skeleton = (set: RailSet): ModelData => {
  let m = cheap.get(set.id);
  if (!m) cheap.set(set.id, (m = buildModel((b) => drawSet(b, set), { lod: 2 })));
  return m;
};

/** Collision bodies of a train. Doorways are open; add `RailDoor.collider` while they are shut. */
export const railColliders = (set: RailSet): readonly ColliderShape[] => skeleton(set).colliders;

/**
 * The driver and the places that look ahead. `SeatDef` knows no direction, so benches along the wall and seats that look back
 * exist only as `sit.N` anchors, which carry their yaw.
 */
export function railSeats(set: RailSet, width: number, driver: SeatDef['pose'] = 'sit-drive'): SeatDef[] {
  const { anchors } = skeleton(set), doors = setDoors(set), cab = anchors.find((a) => a.name === 'seat.driver')!;
  const entry = (p: Vec3): Vec3 => {
    const d = [...doors].sort((a, b) => Math.hypot(a.at[2] - p[2], a.at[0] - p[0]) - Math.hypot(b.at[2] - p[2], b.at[0] - p[0]))[0];
    return d ? [d.at[0] + d.side * 0.7, 0, d.at[2]] : [width / 2 + 0.8, 0, p[2]];
  };
  return [
    { id: 'driver', role: 'driver', position: cab.position, entry: entry(cab.position), pose: driver },
    ...anchors.filter((a) => a.name.startsWith('sit.') && Math.cos(a.yaw) > 0.9).map((a, i): SeatDef => ({ id: `passenger.${i + 1}`, role: 'passenger', position: a.position, entry: entry(a.position), pose: 'sit-ride' })),
  ];
}

export interface RailVehicleDef extends VehicleDef {
  /** The cars one by one, for a module that bends the train round curves and draws equal cars together. */
  consist: RailSet;
  doors: readonly RailDoor[];
}

/** Everything `VehicleDef` needs, from a manifest and a train. */
export function railVehicle(manifest: VehicleManifest, set: RailSet | ((livery?: string) => RailSet), run: Omit<RailPhysics, 'type' | 'cars' | 'carLength'>, sound: VehicleSound, driver: SeatDef['pose'] = 'sit-drive'): RailVehicleDef {
  const make = typeof set === 'function' ? set : () => set, main = make();
  return {
    ...manifest,
    physics: { type: 'rail', ...run, cars: main.cars.length, carLength: main.length / main.cars.length },
    wheels: [], sound, consist: main, doors: setDoors(main),
    get seats() {
      return railSeats(main, manifest.dimensions.width, driver);
    },
    get colliders() {
      return railColliders(main);
    },
    build: (b, { livery }) => drawSet(b, livery ? make(livery) : main),
  };
}
