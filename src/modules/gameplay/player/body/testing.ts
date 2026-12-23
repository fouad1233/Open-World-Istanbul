/** A bare Rapier world with the part of the physics service the player uses, for tests without the rest of the game. */
import RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsService, Vec3 } from '@contracts';
import { Walker, type Wish } from './walker.ts';

export const DT = 1 / 60;

export class TestWorld {
  readonly world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  readonly physics: PhysicsService;
  /** Moves platforms; called before every step. */
  drive: ((t: number) => void) | null = null;
  time = 0;

  constructor() {
    this.world.timestep = DT;
    this.physics = {
      rapier: RAPIER, world: this.world, groups: () => 0xffffffff, groupsOf: () => 0xffffffff, ownerOf: () => null, isUnderground: () => false, onContact: () => () => {},
    } as unknown as PhysicsService;
  }

  static async create(): Promise<TestWorld> {
    await RAPIER.init();
    return new TestWorld();
  }

  box(center: Vec3, size: Vec3, turn: { axis: 'x' | 'y' | 'z'; degrees: number } = { axis: 'y', degrees: 0 }, body?: RAPIER.RigidBody): RAPIER.Collider {
    const a = (turn.degrees * Math.PI) / 360, q = { x: 0, y: 0, z: 0, w: Math.cos(a), [turn.axis]: Math.sin(a) };
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2).setTranslation(...center).setRotation(q), body);
  }

  floor(y = 0): void {
    this.box([0, y - 0.5, 0], [400, 1, 400]);
  }

  /** Steps that rise towards -Z, first edge at `z`. */
  stairs(z: number, rise: number, run: number, count: number, width = 4): void {
    for (let i = 0; i < count; i++) this.box([0, (rise * (i + 1)) / 2, z - run * (i + 0.5)], [width, rise * (i + 1), run]);
    this.box([0, (rise * count) / 2, z - run * count - 5], [width, rise * count, 10]);
  }

  /** Ramp towards -Z that starts at `z` on the ground. */
  ramp(z: number, degrees: number, length = 20): void {
    const a = (degrees * Math.PI) / 180, t = 2;
    this.box([0, (Math.sin(a) * length) / 2 - (Math.cos(a) * t) / 2, z - (Math.cos(a) * length) / 2 - (Math.sin(a) * t) / 2], [8, t, length], { axis: 'x', degrees });
  }

  platform(size: Vec3, at: Vec3): RAPIER.RigidBody {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...at));
    this.box([0, -size[1] / 2, 0], size, undefined, body);
    return body;
  }

  walker(x = 0, y = 0, z = 0): Walker {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
    this.world.createCollider(RAPIER.ColliderDesc.capsule(0.6, 0.28).setTranslation(0, 0.9, 0), body);
    this.world.step();
    const w = new Walker(this.physics, body);
    w.place(x, y, z);
    return w;
  }

  run(w: Walker, seconds: number, wish: Partial<Wish> = {}, each?: (t: number) => void): void {
    const full: Wish = { x: 0, z: 0, speed: 4, ...wish };
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      this.drive?.((this.time += DT));
      w.step(DT, full);
      w.probe.body.setNextKinematicTranslation(w.position);
      this.world.step();
      w.follow(DT);
      each?.(i * DT);
    }
  }
}
