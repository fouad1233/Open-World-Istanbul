import type { CameraService, EnvironmentService, InteriorService, PlayerService, RoadGraphService, WaterService, WorldService } from '@contracts';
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

const RAYS = 16, STEPS = [6, 11, 17, 24] as const;
/** One ray per frame: a full look around takes a quarter of a second. */
const BIG_ROOMS = /mosque|church|station|metro|hall|terminal|museum|stadium|bazaar|cistern/;
const IN_CAR: Muffle = { gain: 0.55, ambience: 0.55, cutoff: 1900, near: 0 };
// The interiors module turns the ambience bus down itself: it knows whether the door is open.
const INDOORS: Muffle = { gain: 0.3, ambience: 1, cutoff: 700, near: 16 };

/** Looks around the listener and says what the place does to sound. */
export class Surroundings {
  /** Metres to the first wall in each direction; Infinity = none within reach. */
  readonly #walls = new Float32Array(RAYS).fill(Infinity);
  readonly #sea = new Uint8Array(RAYS);
  #ray = 0;
  space: Space = 'open';
  underWater = false;

  update(ear: Ear, s: SurroundingServices): void {
    const { world, water } = s;
    this.underWater = !!world && ear.y < 1.5 && world.isWater(ear.x, ear.z) && ear.y < (water?.heightAt(ear.x, ear.z) ?? 0);
    const id = s.interiors?.current;
    if (id) {
      this.space = BIG_ROOMS.test(id) ? 'hall' : 'room';
      return;
    }
    if (world) this.#look(ear, world);
    if (this.#ray !== 0) return;
    const road = s.roads?.nearest(ear.x, ear.z, { maxDistance: 14, y: ear.y });
    this.space = road?.edge.tunnel ? 'tunnel' : classify(this.#walls, this.#sea);
  }

  muffle(s: SurroundingServices): Muffle | null {
    if (s.interiors?.current) return INDOORS;
    const v = s.player?.vehicle, mode = s.camera?.mode;
    const closed = v && v.def.class !== 'cabrio' && (v.def.kind === 'car' || v.def.kind === 'helicopter' || v.def.kind === 'plane' || v.def.kind === 'rail');
    return closed && (mode === 'first-person' || mode === 'vehicle-hood') ? IN_CAR : null;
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
