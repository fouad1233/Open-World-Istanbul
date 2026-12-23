import type { EnvironmentService, Point3, WaterService, WorldService } from '@contracts';
import type { CurrentService } from '@contracts/ext/boats.ts';
import type { Sea } from './boat-dynamics.ts';
import type { Shore } from './mooring.ts';

const CALM: Readonly<Point3> = { x: 0, y: 0, z: 0 };

/** The sea as the boats see it, put together from services that may all be missing: then it is flat, deep and calm. */
export class SeaView implements Sea, Shore {
  water?: WaterService;
  world?: WorldService;
  environment?: EnvironmentService;
  currents?: CurrentService;

  heightAt(x: number, z: number): number {
    return this.water?.heightAt(x, z) ?? 0;
  }

  depthAt(x: number, z: number): number {
    return this.world?.waterDepth(x, z) ?? 60;
  }

  isWater(x: number, z: number): boolean {
    return this.world?.isWater(x, z) ?? true;
  }

  current(x: number, z: number, out: Point3): Point3 {
    if (this.currents) return this.currents.at(x, z, out);
    out.x = out.y = out.z = 0;
    return out;
  }

  get wind(): Readonly<Point3> {
    return this.environment?.wind ?? CALM;
  }
}
