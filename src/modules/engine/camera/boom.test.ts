import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { EntityRef, PhysicsService, WorldService } from '@contracts';
import { Vector3 } from 'three/webgpu';
import { Boom } from './boom.ts';

const DT = 1 / 60, BACK = { x: 0, y: 0, z: 1 }, HEAD = { x: 0, y: 1.6, z: 0 };
let world: RAPIER.World, boom: Boom, inside: (x: number, z: number) => boolean;
const owners = new Map<RAPIER.Collider, EntityRef>();
beforeAll(() => RAPIER.init());
beforeEach(() => {
  world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  owners.clear();
  inside = () => false;
  const physics = { rapier: RAPIER, world, groups: () => 0xffffffff, ownerOf: (c: RAPIER.Collider) => owners.get(c) ?? null } as unknown as PhysicsService;
  boom = new Boom(physics, () => ({ isInsideBuilding: (x: number, z: number) => inside(x, z) }) as unknown as WorldService);
  boom.around({ ignore: null, carrier: null, underground: false });
});

const box = (x: number, y: number, z: number, w: number, h: number, d: number, owner?: EntityRef): RAPIER.Collider => {
  const c = world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z));
  if (owner) owners.set(c, owner);
  world.step();
  return c;
};
const settle = (wish = 3, seconds = 3): number => {
  for (let t = 0; t < seconds; t += DT) boom.solve(HEAD, BACK, wish, DT);
  return boom.reach;
};

describe('boom', () => {
  it('has its full length in the open', () => {
    world.step();
    expect(boom.solve(HEAD, BACK, 3, DT)).toBe(3);
  });

  it('is short of a wall in the very first picture', () => {
    box(0, 2, 2.5, 10, 6, 1);
    expect(boom.solve(HEAD, BACK, 3, DT)).toBeLessThanOrEqual(2 - boom.radius + 0.01);
    expect(settle()).toBeGreaterThan(1.3);
  });

  it('comes out slowly and only after a while', () => {
    const wall = box(0, 2, 2.5, 10, 6, 1), near = settle();
    world.removeCollider(wall, true);
    world.step();
    boom.solve(HEAD, BACK, 3, DT);
    expect(boom.reach).toBeCloseTo(near, 5);
    for (let t = 0; t < 0.5; t += DT) boom.solve(HEAD, BACK, 3, DT);
    expect(boom.reach).toBeGreaterThan(near + 0.3);
    expect(boom.reach).toBeLessThan(3);
    expect(settle()).toBeCloseTo(3, 1);
  });

  it('looks past a lamp post', () => {
    box(0, 2, 1.5, 0.14, 6, 0.14);
    expect(settle()).toBeCloseTo(3, 1);
  });

  it('never takes a wall for a lamp post when a house is behind it', () => {
    box(0, 2, 1.5, 0.14, 6, 0.14);
    inside = (_x, z) => z > 1.6;
    expect(settle()).toBeLessThan(1.5);
  });

  it('does not tremble along a row of balusters', () => {
    for (let x = -6; x < 6; x += 1.4) box(x, 2, 1.8, 0.16, 6, 0.16);
    let turns = 0, before = 0, last = settle();
    for (let t = 0; t < 3; t += DT) {
      const now = boom.solve({ x: t * 1.5 - 2, y: 1.6, z: 0 }, BACK, 3, DT), step = now - last;
      if (Math.abs(step) > 0.02 && Math.sign(step) !== Math.sign(before)) turns++;
      if (Math.abs(step) > 0.02) before = step;
      last = now;
    }
    expect(turns).toBeLessThan(3);
  });

  it('lets small vehicles pass and stops at the wall of a ferry only for its passengers', () => {
    const car = { kind: 'vehicle', radius: 2.4 } as EntityRef, ferry = { kind: 'vehicle', radius: 35 } as EntityRef;
    box(0, 1, 1.8, 4, 3, 1, car);
    expect(settle()).toBeCloseTo(3, 1);
    box(0, 1, 2.4, 4, 5, 0.2, ferry);
    expect(settle()).toBeLessThan(2.2);
    boom.around({ ignore: ferry, carrier: null, underground: false });
    expect(settle()).toBeCloseTo(3, 1);
  });

  it('pulls a shoulder out of the wall beside it', () => {
    box(1, 2, 0, 1, 6, 10);
    const shoulder = new Vector3(0.45, 1.6, 0);
    expect(boom.pull({ x: 0, y: 1.45, z: 0 }, shoulder)).toBe(true);
    expect(shoulder.x).toBeLessThanOrEqual(0.5 - boom.radius + 0.01);
  });
});
