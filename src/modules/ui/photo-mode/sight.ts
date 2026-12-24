/** What the lens sees: landmarks in the picture, how much of them is hidden, where the sun stands. */
import { Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { GameContext, LandmarkEntry, PhysicsLayer, Point3 } from '@contracts';
import type { Scene, Subject } from './score.ts';

const SOLID: readonly PhysicsLayer[] = ['terrain', 'static'];
/** Nothing further away can be recognised, not even the big mosques. */
const REACH = 9000;

interface Known { entry: LandmarkEntry; x: number; y: number; z: number }

export class Sight {
  readonly #ctx: GameContext;
  readonly #known: Known[] = [];
  readonly #p = new Vector3();
  readonly #way = new Vector3();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    const world = ctx.services.get('world');
    for (const d of world.districts.values()) for (const entry of d.landmarks) {
      const { x, z } = world.toLocal(entry.at);
      this.#known.push({ entry, x, z, y: entry.y ?? NaN });
    }
  }

  get count(): number {
    return this.#known.length;
  }

  look(camera: PerspectiveCamera): Subject[] {
    const world = this.#ctx.services.get('world'), { position: eye } = camera, out: Subject[] = [];
    camera.updateMatrixWorld();
    for (const k of this.#known) {
      const { entry: e } = k, distance = Math.hypot(k.x - eye.x, k.z - eye.z);
      // Smaller than two degrees is a dot; inside of it there is nothing to see of it either.
      if (distance > REACH || Math.max(e.height, e.radius * 2) / distance < 0.02 || distance < e.radius * 0.6) continue;
      if (Number.isNaN(k.y) || distance < 600) k.y = e.y ?? world.groundHeight(k.x, k.z);
      // Domes and towers are slimmer at the top than their plot is wide.
      const half = Math.min(e.radius, Math.max(e.height * 0.75, e.radius * 0.6)), box = this.#box(camera, k, half);
      if (!box || box.right < -1 || box.left > 1 || box.top < -1 || box.bottom > 1) continue;
      out.push({ id: e.id, name: e.name, box, distance, clear: this.#clear(eye, k, half) });
    }
    return out;
  }

  #box(camera: PerspectiveCamera, k: Known, half: number): Subject['box'] | null {
    const { x: ex, z: ez } = camera.position, d = Math.hypot(k.x - ex, k.z - ez), sx = (-(k.z - ez) / d) * half, sz = ((k.x - ex) / d) * half;
    const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
    for (const side of [-1, 1]) for (const up of [0.02, 1]) {
      this.#p.set(k.x + sx * side, k.y + k.entry.height * up, k.z + sz * side);
      if (this.#way.copy(this.#p).applyMatrix4(camera.matrixWorldInverse).z > -1) return null;
      this.#p.project(camera);
      box.left = Math.min(box.left, this.#p.x);
      box.right = Math.max(box.right, this.#p.x);
      box.bottom = Math.min(box.bottom, this.#p.y);
      box.top = Math.max(box.top, this.#p.y);
    }
    return box;
  }

  /** Looks at seven points of the landmark. Houses count as far as their colliders are loaded, hills everywhere. */
  #clear(eye: Point3, k: Known, half: number): number {
    const d = Math.hypot(k.x - eye.x, k.z - eye.z), sx = (-(k.z - eye.z) / d) * half * 0.6, sz = ((k.x - eye.x) / d) * half * 0.6, h = k.entry.height;
    const points = [[0, 0.95], [0, 0.72], [0, 0.45], [-1, 0.6], [1, 0.6], [0, 0.2], [0, 0.85]] as const;
    let free = 0;
    for (const [side, up] of points) if (this.sees(eye, { x: k.x + sx * side, y: k.y + h * up, z: k.z + sz * side }, k.entry.radius * 1.15)) free++;
    return free / points.length;
  }

  /** `near` = metres in front of the target where a hit is the target itself. */
  sees(eye: Point3, to: Point3, near: number): boolean {
    const { services } = this.#ctx, way = this.#way.set(to.x - eye.x, to.y - eye.y, to.z - eye.z), d = way.length(), free = d - near;
    if (free < 1) return true;
    way.divideScalar(d);
    if (services.tryGet('physics')?.raycast(eye, way, Math.min(free, 1500), { layers: SOLID })) return false;
    const world = services.get('world');
    for (let s = 60; s < free; s += Math.max(40, s * 0.12)) if (world.groundHeight(eye.x + way.x * s, eye.z + way.z * s) > eye.y + way.y * s + 1) return false;
    return true;
  }

  scene(camera: PerspectiveCamera, roll: number, focus: number, blurred: boolean): Scene {
    const { services } = this.#ctx, environment = services.tryGet('environment'), sun = environment?.sunDirection ?? { x: 0.3, y: 0.7, z: 0.6 }, player = services.tryGet('player');
    const front = camera.getWorldDirection(new Vector3()), flat = Math.hypot(front.x, front.z) * Math.hypot(sun.x, sun.z) || 1;
    let portrait = false;
    if (player?.character.visible) {
      const head = new Vector3().copy(player.character.bone('head', this.#p) as Vector3), d = head.distanceTo(camera.position), at = head.clone().project(camera);
      portrait = d < 14 && Math.abs(at.x) < 0.95 && Math.abs(at.y) < 0.95 && at.z < 1 && this.sees(camera.position, head, 0.6);
    }
    return {
      subjects: this.look(camera), roll, focus, blurred, portrait,
      sunHeight: (Math.asin(Math.max(-1, Math.min(1, sun.y))) * 180) / Math.PI,
      sunSide: (Math.acos(Math.max(-1, Math.min(1, (front.x * sun.x + front.z * sun.z) / flat))) * 180) / Math.PI,
      weather: environment?.weather ?? 'clear',
    };
  }

  /** Metres along the view to whatever is at this place of the picture. */
  depth(camera: PerspectiveCamera, x: number, y: number): number {
    const way = this.#way.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize().clone(), { services } = this.#ctx;
    const along = way.dot(camera.getWorldDirection(new Vector3())), eye = camera.position;
    const hit = services.tryGet('physics')?.raycast(eye, way, 1500), player = services.tryGet('player');
    let d = hit?.distance ?? 1500;
    // The body of the player is no obstacle for rays, but the first thing people tap.
    if (player?.character.visible) {
      const chest = player.character.bone('chest', this.#p) as Vector3, t = chest.clone().sub(eye).dot(way);
      if (t > 0 && t < d && eye.clone().addScaledVector(way, t).distanceTo(chest) < 0.55) d = t;
    }
    return d * along;
  }
}
