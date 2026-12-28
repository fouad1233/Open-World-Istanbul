import type { CameraService, EnvironmentService, InteriorService, PlayerService, Point3, RoadGraphService, Vehicle, WaterService, WorldService } from '@contracts';
import type { Ear } from '../mix/hearing.ts';
import type { Space } from '../mix/impulse.ts';
import { Cabin, OpenRide, type Left, type Muffle } from '../mix/cabin.ts';

export interface SurroundingServices {
  world?: WorldService;
  roads?: RoadGraphService;
  water?: WaterService;
  interiors?: InteriorService;
  environment?: EnvironmentService;
  player?: PlayerService;
  camera?: CameraService;
}

/** One ray per frame: a full look around takes a quarter of a second. */
const RAYS = 16, STEPS = [6, 11, 17, 24] as const;
/** Metres at which every direction is probed for a shore. */
const SHORE = [5, 12, 24, 42] as const;
const BIG_ROOMS = /mosque|church|station|metro|hall|terminal|museum|stadium|bazaar|cistern/;
const wall = (outside: Left, near: number, ambience = outside): Muffle => ({ near, left: (_id, own, bus) => (own ? null : bus === 'ambience' ? ambience : outside) });
/** A tram, a helicopter, a plane: from the seat, and with the camera behind it. */
const IN_CRAFT = wall({ gain: 0.35, cutoff: 1200 }, 0), BEHIND_CRAFT = wall({ gain: 0.6, cutoff: 3000 }, 0), CRAFT = new Set(['helicopter', 'plane', 'rail']);
// The interiors module turns the ambience bus down itself: it knows whether the door is open.
const INDOORS = wall({ gain: 0.3, cutoff: 700 }, 16, { gain: 1, cutoff: 700 });
/** Has windows, and they are up. A formula car has none. */
export const isClosedCar = (v: Vehicle | null | undefined): boolean => v?.def.kind === 'car' && v.def.class !== 'cabrio' && v.def.sound.engine !== 'f1';
const OPEN = new Set(['car', 'bike', 'bicycle']);

/** Looks around the listener and says what the place does to sound. */
export class Surroundings {
  /** Metres to the first wall in each direction; Infinity = none within reach. */
  readonly #walls = new Float32Array(RAYS).fill(Infinity);
  readonly #sea = new Uint8Array(RAYS);
  /** Metres to water in each direction; Infinity = none within earshot of a quay. */
  readonly #edge = new Float32Array(RAYS).fill(Infinity);
  readonly #shore: Point3 = { x: 0, y: 0, z: 0 };
  #ray = 0;
  /** Where the waves are heard from at street level, at sea level; null = no water near, or indoors. */
  shore: Point3 | null = null;
  space: Space = 'open';
  underWater = false;
  readonly #cabin = new Cabin();
  readonly #open = new OpenRide();
  #sat = false;

  update(ear: Ear, s: SurroundingServices): void {
    const { world, water } = s;
    this.underWater = !!world && ear.y < 1.5 && world.isWater(ear.x, ear.z) && ear.y < (water?.heightAt(ear.x, ear.z) ?? 0);
    const id = s.interiors?.current;
    if (id) {
      this.shore = null;
      this.space = BIG_ROOMS.test(id) ? 'hall' : 'room';
      return;
    }
    if (world) this.#look(ear, world);
    if (this.#ray !== 0) return;
    this.shore = this.#nearestShore(ear);
    const road = s.roads?.nearest(ear.x, ear.z, { maxDistance: 14, y: ear.y });
    this.space = road?.edge.tunnel ? 'tunnel' : classify(this.#walls, this.#sea);
  }

  /** `radio`: the player's own radio plays. In a car the camera makes no difference: whoever drives sits inside. */
  muffle(dt: number, s: SurroundingServices, radio: boolean): Muffle | null {
    const v = s.player?.vehicle, sits = isClosedCar(v), mode = s.camera?.mode;
    if (sits && !this.#sat) this.#cabin.opened();
    this.#sat = sits;
    if (s.interiors?.current) return INDOORS;
    if (sits) {
      this.#cabin.update(dt, radio);
      return this.#cabin;
    }
    if (v && OPEN.has(v.def.kind)) {
      this.#open.update(Math.abs(v.speed));
      return this.#open;
    }
    if (!v || !CRAFT.has(v.def.kind)) return null;
    return mode === 'first-person' || mode === 'vehicle-hood' ? IN_CRAFT : BEHIND_CRAFT;
  }

  #look(ear: Ear, world: WorldService): void {
    const i = this.#ray, a = (i / RAYS) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    this.#ray = (i + 1) % RAYS;
    this.#walls[i] = Infinity;
    // High above the roofs there are no walls.
    if (ear.y - world.groundHeight(ear.x, ear.z) < 25) {
      for (const r of STEPS) {
        if (!world.isInsideBuilding(ear.x + dx * r, ear.z + dz * r)) continue;
        this.#walls[i] = r;
        break;
      }
    }
    this.#sea[i] = world.isWater(ear.x + dx * 60, ear.z + dz * 60) ? 1 : 0;
    this.#edge[i] = Infinity;
    // From high up (bridges, hills) the slapping is not heard.
    if (ear.y < 25) {
      for (const r of SHORE) {
        if (!world.isWater(ear.x + dx * r, ear.z + dz * r)) continue;
        this.#edge[i] = r;
        break;
      }
    }
  }

  /** As far as the closest water, towards where the most of it is; surrounded by water it is all around the head. */
  #nearestShore(ear: Ear): Point3 | null {
    let x = 0, z = 0, weight = 0, nearest = Infinity;
    for (let i = 0; i < RAYS; i++) {
      const r = this.#edge[i]!, a = (i / RAYS) * Math.PI * 2;
      if (r === Infinity) continue;
      x += Math.cos(a) / r;
      z += Math.sin(a) / r;
      weight += 1 / r;
      nearest = Math.min(nearest, r);
    }
    if (!weight) return null;
    this.#shore.x = ear.x + (x / weight) * nearest;
    this.#shore.z = ear.z + (z / weight) * nearest;
    return this.#shore;
  }
}

/** Walls on two opposite sides make a street; a wide view over water sends the sound to the other shore. */
export function classify(walls: ArrayLike<number>, sea: ArrayLike<number>): Space {
  const n = walls.length, half = n / 2;
  let facing = 0, near = 0, wet = 0;
  for (let i = 0; i < n; i++) {
    if (walls[i]! < Infinity) near++;
    if (i < half && walls[i]! < Infinity && walls[i + half]! < Infinity) facing++;
    wet += sea[i]!;
  }
  if (facing >= 2 || near >= n * 0.45) return 'street';
  if (wet >= n * 0.35) return 'water';
  return 'open';
}
