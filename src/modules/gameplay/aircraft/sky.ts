import type RAPIER from '@dimforge/rapier3d-compat';
import type { EnvironmentService, PhysicsService, Point3, SurfaceType, WaterService, WorldService } from '@contracts';

/** What an aircraft feels of the world. */
export interface Sky {
  readonly wind: Readonly<Point3>;
  /** Metres to the first solid thing below or in front, Infinity without one. Leaves the normal in `normal`. */
  ray(from: Point3, direction: Point3, reach: number, self: RAPIER.RigidBody): number;
  readonly normal: Readonly<Point3>;
  /** Ground, bridge deck or water below a point. */
  surface(x: number, y: number, z: number): number;
  /** Height of the water, -Infinity over land. */
  water(x: number, z: number): number;
  ground(x: number, z: number): SurfaceType;
}

const CALM: Readonly<Point3> = { x: 0, y: 0, z: 0 };

/** The real world, put together from services that may be missing. */
export class WorldSky implements Sky {
  physics?: PhysicsService;
  world?: WorldService;
  environment?: EnvironmentService;
  sea?: WaterService;
  readonly normal: Point3 = { x: 0, y: 1, z: 0 };

  get wind(): Readonly<Point3> {
    return this.environment?.wind ?? CALM;
  }

  ray(from: Point3, direction: Point3, reach: number, self: RAPIER.RigidBody): number {
    const hit = this.physics?.raycast(from, direction, reach, { ignore: self });
    if (!hit) return Infinity;
    [this.normal.x, this.normal.y, this.normal.z] = hit.normal;
    return hit.distance;
  }

  surface(x: number, y: number, z: number): number {
    return Math.max(this.world?.surfaceHeight(x, z, y) ?? 0, this.water(x, z));
  }

  water(x: number, z: number): number {
    if (this.world && !this.world.isWater(x, z)) return -Infinity;
    return this.sea?.heightAt(x, z) ?? (this.world ? 0 : -Infinity);
  }

  ground(x: number, z: number): SurfaceType {
    return this.world?.surfaceType(x, z) ?? 'asphalt';
  }
}
