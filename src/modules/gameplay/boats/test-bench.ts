/** Fake world for the tests: one Rapier world, a sea made of sines and boats without a model. */
import RAPIER from '@dimforge/rapier3d-compat';
import type { BoatPhysics, EntityRef, Point3, Vehicle } from '@contracts';
import { BoatController } from './boat-controller.ts';
import type { Sea } from './boat-dynamics.ts';
import type { Shore } from './mooring.ts';

export const SPEEDBOAT: BoatPhysics = { type: 'boat', mass: 1500, power: 170, topSpeedKmh: 80, length: 6.5, beam: 2.4, draft: 0.45, turnRate: 1.1, planing: 1 };
export const FISHING_BOAT: BoatPhysics = { type: 'boat', mass: 4200, power: 45, topSpeedKmh: 20, length: 8.5, beam: 2.9, draft: 0.75, turnRate: 0.5, planing: 0.1 };
export const FERRY: BoatPhysics = { type: 'boat', mass: 680000, power: 1500, topSpeedKmh: 28, length: 70, beam: 13, draft: 3, turnRate: 0.07, planing: 0 };
export const JET_SKI: BoatPhysics = { type: 'boat', mass: 430, power: 90, topSpeedKmh: 95, length: 3.2, beam: 1.2, draft: 0.3, turnRate: 1.8, planing: 1 };

export interface Wave { length: number; height: number; heading: number }

/** Sines that run with the speed of deep-water waves. */
export class TestSea implements Sea, Shore {
  time = 0;
  waves: Wave[] = [];
  readonly wind = { x: 0, y: 0, z: 0 };
  readonly stream = { x: 0, z: 0 };
  depth = 50;
  /** Land lies east of this line. */
  quayX = Infinity;

  heightAt = (x: number, z: number): number => this.waves.reduce((sum, w, i) => {
    const k = (2 * Math.PI) / w.length;
    return sum + (w.height / 2) * Math.sin(k * (x * Math.sin(w.heading) - z * Math.cos(w.heading)) - Math.sqrt(9.81 * k) * this.time + i * 2);
  }, 0);
  isWater = (x: number): boolean => x < this.quayX;
  depthAt = (x: number): number => (this.isWater(x) ? this.depth : 0);
  current = (_x: number, _z: number, out: Point3): Point3 => Object.assign(out, { x: this.stream.x, y: 0, z: this.stream.z });
}

export const DRIVER = { id: 1, kind: 'player' } as unknown as EntityRef;

export class Bench {
  readonly world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  readonly sea = new TestSea();
  readonly boats: BoatController[] = [];
  fixedDt = 1 / 60;
  #rest = 0;

  boat(physics: BoatPhysics, at: { x?: number; y?: number; z?: number; yaw?: number; driver?: boolean } = {}): BoatController {
    const { yaw = 0 } = at, { length, beam, draft } = physics, top = 0.25 * length ** 0.62;
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x ?? 0, at.y ?? 0, at.z ?? 0).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCcdEnabled(true));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(beam / 2, (draft + top) / 2, length / 2).setTranslation(0, (top - draft) / 2, 0).setFriction(0.6), body);
    const vehicle = {
      id: this.boats.length + 1, def: { id: 'test', physics }, body, mode: 'dynamic', health: 1000, engineOn: true, driver: at.driver === false ? null : DRIVER,
      controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0, pitch: 0, roll: 0, yaw: 0, collective: 0, boost: 0, horn: false },
    } as unknown as Vehicle;
    const boat = new BoatController(vehicle, this.sea);
    this.boats.push(boat);
    return boat;
  }

  wall(x: number, z: number, halfX: number, halfZ: number): void {
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(halfX, 6, halfZ).setTranslation(x, -4, z).setFriction(0.8));
  }

  step(): void {
    const dt = this.fixedDt;
    for (const b of this.boats) b.fixedUpdate(dt);
    this.world.timestep = dt;
    this.world.step();
  }

  /** Same clock as the kernel: frames of any length with steps of 1/60 s; the waves move once per frame. */
  run(seconds: number, fps = 60, each?: (boat: BoatController) => void): void {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      this.#rest += 1 / fps;
      this.sea.time += 1 / fps;
      while (this.#rest >= this.fixedDt - 1e-9) {
        this.#rest -= this.fixedDt;
        this.step();
        for (const b of this.boats) each?.(b);
      }
    }
    for (const b of this.boats) b.frame.read(b.vehicle.body);
  }
}
