import type { CameraService, EnvironmentService, InteriorService, PlayerService, Point3, RoadGraphService, Vehicle, WaterService, WorldService } from '@contracts';
import type { Ear } from '../mix/hearing.ts';
import type { Space } from '../mix/impulse.ts';
import type { Muffle } from '../mix/sound.ts';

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
const IN_CAR: Muffle = { gain: 0.35, ambience: 0.35, cutoff: 1200, near: 0 };
/** The camera hangs behind the car, but the player sits in it with the windows up. */
const BEHIND_CAR: Muffle = { gain: 0.65, ambience: 0.5, cutoff: 3000, near: 0 };
// The interiors module turns the ambience bus down itself: it knows whether the door is open.
const INDOORS: Muffle = { gain: 0.3, ambience: 1, cutoff: 700, near: 16 };

const CLOSED = new Set(['car', 'helicopter', 'plane', 'rail']);
const closed = (v: Vehicle | null | undefined): boolean => !!v && v.def.class !== 'cabrio' && CLOSED.has(v.def.kind);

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

  muffle(s: SurroundingServices): Muffle | null {
    if (s.interiors?.current) return INDOORS;
    return this.inCar(s) ? IN_CAR : closed(s.player?.vehicle) ? BEHIND_CAR : null;
  }

  /** The ears are inside a closed vehicle. */
  inCar(s: SurroundingServices): boolean {
    const mode = s.camera?.mode;
    return closed(s.player?.vehicle) && (mode === 'first-person' || mode === 'vehicle-hood');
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
