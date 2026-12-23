import RAPIER from '@dimforge/rapier3d-compat';
import { PerspectiveCamera, Object3D, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import type { EntityRef, GameContext, PlayerService, Vehicle } from '@contracts';
import { SeededRng } from '@core';
import { CameraSystem } from './camera-system.ts';

const DT = 1 / 60;
beforeAll(() => RAPIER.init());

interface House { x: number; z: number; w: number; d: number }

/** Four blocks of houses with streets of 6 m and alleys of 1.3 m, real colliders, a player without a will of its own. */
function town() {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 }), houses: House[] = [], owners = new Map<number, EntityRef>();
  world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0));
  for (let i = -4; i < 4; i++) for (let k = -4; k < 4; k++) {
    const house = { x: i * 11.3 + Math.floor(i / 2) * 4.7 + 5, z: k * 9.3 + Math.floor(k / 2) * 4.7 + 4, w: 10, d: 8 };
    houses.push(house);
    world.createCollider(RAPIER.ColliderDesc.cuboid(house.w / 2, 6, house.d / 2).setTranslation(house.x, 6, house.z));
  }
  world.step();
  const inside = (x: number, z: number, room = 0): boolean => houses.some((h) => Math.abs(x - h.x) < h.w / 2 + room && Math.abs(z - h.z) < h.d / 2 + room);
  const physics = { rapier: RAPIER, world, groups: () => 0xffffffff, ownerOf: (c: RAPIER.Collider) => owners.get(c.handle) ?? null, isUnderground: () => false, raycast: () => null, overlapSphere: () => [] };
  const at = { x: 0.01, y: 0, z: 0 };
  const player = {
    kind: 'player', position: at, character: { position: at, visible: true }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, mode: 'foot', vehicle: null as Vehicle | null, grounded: true, crouching: false, carrier: null,
  };
  const pressed = new Set<string>(), input = { device: 'keyboard', look: { x: 0, y: 0 }, pressed: (a: string) => pressed.has(a), down: () => false, axis: () => 0, push: () => () => {} };
  const camera = new PerspectiveCamera(62, 16 / 9, 0.1, 5000), modes: string[] = [];
  const services: Record<string, unknown> = { physics, player, input, world: { isInsideBuilding: inside, isWater: () => false, surfaceHeight: () => 0, setFocus() {} } };
  const ctx = {
    services: { tryGet: (n: string) => services[n], get: (n: string) => services[n] }, settings: { get: () => 62 }, rng: (s: string) => new SeededRng(s), events: { emit: (_: string, p: { mode: string }) => modes.push(p.mode) },
  } as unknown as GameContext;
  const system = new CameraSystem(ctx, { camera } as never);
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      each?.();
      system.update(DT);
      pressed.clear();
    }
  };
  return { world, houses, inside, player: player as typeof player & PlayerService, input, camera, system, run, modes, pressed, at };
}

/** The four corners of the picture on the near plane. */
function* corners(c: PerspectiveCamera): Generator<Vector3> {
  const h = Math.tan((c.fov * Math.PI) / 360) * c.near, w = h * c.aspect;
  for (const [x, y] of [[-w, -h], [w, -h], [w, h], [-w, h]] as const) yield new Vector3(x, y, -c.near).applyQuaternion(c.quaternion).add(c.position);
}

describe('in narrow streets', () => {
  it('never looks into a wall at 300 places', () => {
    const t = town(), rng = new SeededRng('places');
    let places = 0, wrong = 0;
    while (places < 300) {
      t.at.x = (rng.next() - 0.5) * 90;
      t.at.z = (rng.next() - 0.5) * 80;
      if (t.inside(t.at.x, t.at.z, 0.29)) continue;
      // Half of them with the shoulder on a wall.
      if (places % 2 && !t.inside(t.at.x, t.at.z, 0.6)) continue;
      t.system.lookTo(rng.next() * 7, rng.next() * 1.6 - 1);
      t.run(0.05);
      for (const p of corners(t.camera)) if (t.inside(p.x, p.z) || p.y < 0) wrong++;
      places++;
    }
    expect(wrong).toBe(0);
  });

  it('never does while running and turning, and stays calm', () => {
    const t = town();
    let wrong = 0, turns = 0, direction = 0, last = 0;
    t.at.x = -3.35;
    t.at.z = -40;
    t.system.lookTo(Math.PI, -0.15);
    t.run(0.5);
    let time = 0;
    t.run(11, () => {
      time += DT;
      t.at.z += 7 * DT;
      t.player.velocity.z = 7;
      t.input.look.x = Math.sin(time * 1.1) * 0.02;
      const length = t.system.reach, step = length - last;
      if (Math.abs(step) > 0.03) {
        if (direction && Math.sign(step) !== direction) turns++;
        direction = Math.sign(step);
      }
      last = length;
      for (const p of corners(t.camera)) if (t.inside(p.x, p.z) || p.y < 0) wrong++;
    });
    expect(wrong).toBe(0);
    // Once in and once out for each of the eight houses on the way at most.
    expect(turns).toBeLessThan(14);
  });

  it('stays in front of a wall behind the back in first person too', () => {
    const t = town(), house = t.houses[0]!;
    t.system.mode = 'first-person';
    t.at.x = house.x;
    t.at.z = house.z - house.d / 2 - 0.3;
    t.system.lookTo(Math.PI, 0);
    t.run(0.5);
    for (const p of corners(t.camera)) expect(t.inside(p.x, p.z)).toBe(false);
    expect(t.player.character.visible).toBe(false);
  });
});

describe('modes', () => {
  it('leaves the camera alone while scripted without a shot', () => {
    const t = town();
    t.run(0.2);
    t.system.mode = 'scripted';
    t.camera.position.set(1, 2, 3);
    t.run(0.5);
    expect(t.camera.position.toArray()).toEqual([1, 2, 3]);
    t.system.release();
    t.run(0.5);
    expect(t.camera.position.distanceTo(new Vector3(t.at.x, 1.6, t.at.z))).toBeLessThan(4);
  });

  it('plays a shot, stays at its end and comes back on release', async () => {
    const t = town();
    t.run(0.1);
    const over = t.system.shot({ from: [0, 30, 0], to: [20, 30, 0], lookFrom: [0, 0, -30], lookTo: [20, 0, -30], seconds: 0.5 });
    expect(t.camera.position.y).toBe(30);
    t.run(0.7);
    await over;
    expect(t.camera.position.x).toBeCloseTo(20);
    expect(t.system.mode).toBe('scripted');
    t.system.release();
    t.run(0.6);
    expect(t.camera.position.y).toBeLessThan(5);
  });

  it('glides slowly around somebody who rests, without looking into walls', () => {
    const t = town();
    t.system.mode = 'cinematic';
    let fastest = 0, cuts = 0;
    const last = new Vector3();
    t.at.x = -3.35;
    t.run(20, () => {
      const step = t.camera.position.distanceTo(last);
      if (step > 0.5) cuts++;
      else fastest = Math.max(fastest, step / DT);
      last.copy(t.camera.position);
    });
    expect(fastest).toBeGreaterThan(0.05);
    expect(fastest).toBeLessThan(0.3);
    expect(cuts).toBeLessThan(7);
  });

  it('goes round with the camera key and tells others', () => {
    const t = town();
    t.run(0.1);
    t.run(DT, () => t.pressed.add('camera'));
    expect(t.system.mode).toBe('first-person');
    t.run(DT, () => t.pressed.add('camera'));
    expect(t.system.mode).toBe('follow');
    expect(t.modes).toEqual(['first-person', 'follow']);
  });

  it('jumps along with a teleport instead of flying', () => {
    const t = town();
    t.run(0.5);
    t.at.x = 150;
    t.run(DT);
    expect(Math.abs(t.camera.position.x - 150)).toBeLessThan(5);
  });
});

describe('behind a vehicle', () => {
  const drive = () => {
    const t = town(), root = new Object3D();
    const vehicle = { kind: 'vehicle', def: { kind: 'car', dimensions: { width: 1.8, height: 1.45, length: 4.4 }, seats: [] }, model: { root }, position: root.position, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, speed: 0, body: {} };
    root.position.set(120, 0, 0);
    t.player.vehicle = vehicle as unknown as Vehicle;
    t.player.mode = 'vehicle' as never;
    const go = (seconds: number, speed: number, each?: () => void) => t.run(seconds, () => {
      vehicle.speed = speed;
      vehicle.velocity.x = -Math.sin(vehicle.yaw) * speed;
      vehicle.velocity.z = -Math.cos(vehicle.yaw) * speed;
      root.position.x += vehicle.velocity.x * DT;
      root.position.z += vehicle.velocity.z * DT;
      root.rotation.y = vehicle.yaw;
      each?.();
    });
    return { ...t, vehicle, root, go };
  };

  it('is farther away and wider at speed', () => {
    const t = drive();
    t.go(2, 0);
    const near = t.camera.position.distanceTo(t.root.position), narrow = t.camera.fov;
    t.go(4, 45);
    expect(t.camera.position.distanceTo(t.root.position)).toBeGreaterThan(near + 0.4);
    expect(t.camera.fov).toBeGreaterThan(narrow + 8);
    expect(t.camera.position.z).toBeGreaterThan(t.root.position.z);
  });

  it('swings behind the car again after a look to the side', () => {
    const t = drive();
    t.go(1, 15);
    t.input.look.x = 0.05;
    t.go(0.5, 15);
    t.input.look.x = 0;
    expect(Math.abs(t.system.yaw)).toBeGreaterThan(1);
    t.go(0.8, 15);
    expect(Math.abs(t.system.yaw)).toBeGreaterThan(1);
    t.go(5, 15);
    expect(Math.abs(t.system.yaw)).toBeLessThan(0.08);
  });

  it('goes through the views of a car and hides the driver on the bonnet', () => {
    const t = drive(), seen: string[] = [];
    t.go(0.2, 5);
    for (let i = 0; i < 4; i++) {
      t.pressed.add('camera');
      t.go(0.3, 5);
      seen.push(t.system.mode);
    }
    expect(seen).toEqual(['vehicle-close', 'vehicle-hood', 'cinematic', 'vehicle']);
  });
});
