import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { EntityKind, EntityRef, EntityService, VehicleService } from '@contracts';
import '@contracts/ext/player.ts';
import { roomOf } from './motion.ts';

/** Boxes in one picture. Metres from the camera within which people and animals get one: farther away they are a few pixels high. */
export const MOST = 48;
const PEOPLE = 45;
const KINDS: readonly EntityKind[] = ['player', 'npc', 'animal'];
/** Metres and radians in one picture under which a thing counts as standing. */
const STILL = 0.0015, TURNS = 0.0004;

/** Where a thing is and was, the number of the picture in which it was seen last, and how large it is in the picture. */
interface Pose { seen: number; size: number; /** Arms, legs and tails go their own ways inside the box. */ readonly limbs: boolean; readonly now: Matrix4; readonly before: Matrix4 }
const bySize = (a: Pose, b: Pose): number => b.size - a.size;

const place = new Vector3(), turn = new Quaternion(), half = new Vector3(), up = new Vector3(), Y = new Vector3(0, 1, 0), into = new Matrix4();

/**
 * Boxes around whatever moves by itself. A pixel of the scene inside one was, one picture ago, where the box was then: that is how the past of a
 * car, a tram, a walker is found, and that of the own car, which rides along with the camera. No material has to know about it.
 */
export class Movers {
  /** Things with a box in this picture. */
  count = 0;
  /** For the shader, one for each box: box (-1..1) → picture, camera → box (w = 2 for a body with limbs, otherwise 1), camera → last picture. */
  readonly toPicture = Array.from({ length: MOST }, () => new Matrix4());
  readonly toBox = Array.from({ length: MOST }, () => new Matrix4());
  readonly toPast = Array.from({ length: MOST }, () => new Matrix4());
  readonly #poses = new WeakMap<EntityRef, Pose>();
  readonly #found: Pose[] = [];
  #picture = 0;

  /** Once for every picture, after everything has moved. */
  look(vehicles: VehicleService | null | undefined, entities: EntityService | null | undefined, eye: Vector3): void {
    this.#picture++;
    this.#found.length = 0;
    if (vehicles) for (const v of vehicles.all) {
      const far = place.copy(v.position).distanceTo(eye), long = v.def.dimensions.length;
      if (far > 60 + long * 12) continue;
      this.#see(v, roomOf(v.def, half), v.turn ? turn.copy(v.turn) : turn.setFromAxisAngle(Y, v.yaw), far, 0.05, false);
    }
    if (entities) for (const e of entities.near(eye, PEOPLE, KINDS)) {
      // Whoever sits in a vehicle goes with its box.
      if (vehicles?.vehicleOf?.(e)) continue;
      const r = Math.max(0.3, e.radius) + 0.25;
      this.#see(e, half.set(r, e.kind === 'animal' ? Math.max(0.3, r * 0.8) : 1, r), turn.setFromAxisAngle(Y, e.yaw), place.copy(e.position).distanceTo(eye), 0.02, true);
    }
    // The largest in the picture first in line for a box, the smallest drawn last: a walker on a ferry belongs to himself.
    this.#found.sort(bySize);
  }

  /** `lift` = metres between the ground and the box, which must not take the road along. */
  #see(e: EntityRef, room: Vector3, q: Quaternion, far: number, lift: number, limbs: boolean): void {
    let pose = this.#poses.get(e);
    if (!pose) this.#poses.set(e, (pose = { seen: -1, size: 0, limbs, now: new Matrix4(), before: new Matrix4() }));
    const known = pose.seen === this.#picture - 1;
    if (known) pose.before.copy(pose.now);
    pose.seen = this.#picture;
    place.copy(e.position).addScaledVector(up.copy(Y).applyQuaternion(q), room.y + lift);
    pose.now.compose(place, q, room);
    if (!known || !moved(pose.before.elements, pose.now.elements)) return;
    pose.size = room.length() / Math.max(1, far);
    this.#found.push(pose);
  }

  /** After `look`. `picture` = world → this picture, `past` = world → the last one, `camera` = camera → world. */
  arrange(picture: Matrix4, past: Matrix4, camera: Matrix4): void {
    this.count = Math.min(MOST, this.#found.length);
    for (let i = 0; i < this.count; i++) {
      const { now, before, limbs } = this.#found[i]!;
      this.toPicture[i]!.multiplyMatrices(picture, now);
      this.toBox[i]!.multiplyMatrices(into.copy(now).invert(), camera);
      this.toPast[i]!.multiplyMatrices(past, before).multiply(this.toBox[i]!);
      this.toBox[i]!.elements[15] = limbs ? 2 : 1;
    }
  }
}

function moved(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (Math.abs(a[12]! - b[12]!) + Math.abs(a[13]! - b[13]!) + Math.abs(a[14]! - b[14]!) > STILL) return true;
  // The axes are as long as the box; a turn moves its corners.
  return Math.abs(a[0]! - b[0]!) + Math.abs(a[2]! - b[2]!) + Math.abs(a[8]! - b[8]!) + Math.abs(a[9]! - b[9]!) > TURNS;
}
