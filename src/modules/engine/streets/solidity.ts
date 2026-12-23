import type { ColliderShape, PhysicsService, Point3, TileView } from '@contracts';
import type { StreetCell, StreetTile } from '@contracts/ext/streets.ts';

/** Sidewalks become solid when the camera is this close; one square of 64 m per frame. */
const REACH = 170;
/** Tiles with at least this priority hold the player or will in a moment (`TileView.priority`, 100 = distance 0). */
const HERE = 99.5;

interface Waiting { cell: StreetCell; view: TileView; physics: PhysicsService }

/**
 * Collision shapes of the streets. Decks and walls exist as soon as the tile does; the many triangles of the sidewalks
 * follow around the player, because physics needs about a millisecond for each thousand of them.
 */
export class Solidity {
  #waiting: Waiting[] = [];

  get waiting(): number {
    return this.#waiting.length;
  }

  async add(tile: StreetTile, view: TileView, physics: PhysicsService, main: (task: () => void) => Promise<void>): Promise<void> {
    const now = (view.priority ?? 0) >= HERE, make = (cell: StreetCell): Promise<void> => main(() => {
      if (!view.signal.aborted) build(cell, view, physics);
    });
    if (!now) {
      for (const cell of tile.raised) this.#waiting.push({ cell, view, physics });
      view.onDispose(() => (this.#waiting = this.#waiting.filter((w) => w.view !== view)));
    }
    await Promise.all((now ? [...tile.firm, ...tile.raised] : tile.firm).map(make));
  }

  /** Makes the nearest waiting square solid when it is close enough. */
  update(camera: Point3): void {
    let best = REACH, found = -1;
    for (let i = 0; i < this.#waiting.length; i++) {
      const { cell, view } = this.#waiting[i], d = Math.hypot(view.data.x + cell.x - camera.x, view.data.z + cell.z - camera.z);
      if (d < best) best = d, found = i;
    }
    if (found < 0) return;
    const [w] = this.#waiting.splice(found, 1);
    build(w.cell, w.view, w.physics);
  }
}

function build(cell: StreetCell, view: TileView, physics: PhysicsService): void {
  view.onDispose(physics.addStatic(shapes(cell), { position: [view.data.x, 0, view.data.z], yaw: 0 }, 'static'));
}

function shapes(cell: StreetCell): ColliderShape[] {
  const out: ColliderShape[] = [], b = cell.boxes;
  for (let i = 0; i < b.length; i += 9) out.push({ shape: 'box', center: [b[i], b[i + 1], b[i + 2]], halfExtents: [b[i + 3], b[i + 4], b[i + 5]], rotation: turned(b[i + 6], b[i + 7]) });
  if (cell.indices.length) out.push({ shape: 'mesh', positions: cell.positions, indices: cell.indices });
  return out;
}

/** Pitch first, then yaw, as the Euler angles in the order x, y, z that colliders use. */
export function turned(pitch: number, yaw: number): [number, number, number] {
  // R = Ry(yaw) · Rx(pitch), written as Rx(a) · Ry(b) · Rz(c).
  const [sp, cp, sy, cy] = [Math.sin(pitch), Math.cos(pitch), Math.sin(yaw), Math.cos(yaw)];
  return [Math.atan2(sp, cy * cp), Math.asin(Math.min(1, Math.max(-1, sy * cp))), Math.atan2(-sy * sp, cy)];
}
