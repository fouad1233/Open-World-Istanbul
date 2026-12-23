import RAPIER from '@dimforge/rapier3d-compat';
import { Scene, Vector3 } from 'three/webgpu';
import { beforeAll, expect, it } from 'vitest';
import type { PhysicsService, VehicleService } from '@contracts';
import { buildShape } from '../shapes/build.ts';
import { KnockOver } from './knock-over.ts';
import type { NameSigns } from './name-signs.ts';
import type { LiveTile, PropField } from './prop-field.ts';

beforeAll(() => RAPIER.init());

/** One tile with props in a row along x; a car of 1.4 t drives at them. */
function scene(kinds: string[], speed: number) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0));
  const place = new Float32Array(kinds.flatMap((_, i) => [10 + i * 12, 0, 10, 0, 1])), cells = new Uint32Array(65).fill(kinds.length, 1);
  const tile = { key: '0_0', x: 0, z: 0, hidden: new Uint8Array(kinds.length), state: new Uint8Array(kinds.length), props: { kinds, count: kinds.length, kind: Uint16Array.from(kinds, (_, i) => i), place, cells, texts: [], signals: new Uint32Array(0) } } as unknown as LiveTile;
  const shapes = kinds.map((k) => buildShape(k)!);
  const field = { tiles: new Map([['0_0', tile]]), pool: (_: LiveTile, i: number) => ({ shape: shapes[i], parts: () => [] }), touch() {} } as unknown as PropField;
  const statics = new Set<object>();
  const physics = {
    rapier: RAPIER,
    addStatic: () => {
      const one = {};
      statics.add(one);
      return () => void statics.delete(one);
    },
    createBody: (desc: RAPIER.RigidBodyDesc, list: ReadonlyArray<{ shape: string; halfExtents?: number[]; center?: number[] }>) => {
      const body = world.createRigidBody(desc);
      for (const c of list) world.createCollider(RAPIER.ColliderDesc.cuboid(0.2, c.halfExtents?.[1] ?? 0.4, 0.2).setTranslation(0, c.center?.[1] ?? 0.4, 0), body);
      return body;
    },
    removeBody: (b: RAPIER.RigidBody) => world.removeRigidBody(b),
  } as unknown as PhysicsService;
  // Yaw -90 degrees: the front looks along +x.
  const position = new Vector3(-2, 0.5, 10);
  const car = { position, velocity: new Vector3(speed, 0, 0), yaw: -Math.PI / 2, def: { dimensions: { length: 4.2, width: 1.8, height: 1.5 } }, body: { mass: () => 1400, applyImpulse() {} } };
  const loose: string[] = [], signs = { lines: () => undefined, redraw() {} } as unknown as NameSigns;
  const knock = new KnockOver(field, signs, { physics, scene: new Scene(), vehicles: () => ({ all: [car] }) as unknown as VehicleService, vfx: () => undefined, audio: () => undefined });
  knock.onLoose = (_, i, now) => loose.push(`${kinds[i]} ${now ? 'down' : 'up'}`);
  const run = (seconds: number, eye: Vector3): void => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      knock.fixedUpdate(1 / 60);
      world.step();
      position.x += car.velocity.x / 60;
      knock.update(1 / 60, eye);
    }
  };
  return { run, loose, tile, knock, statics, world };
}

it('a fast car runs lamp and bin over, and both come back when the player has left', () => {
  const s = scene(['lamp-park', 'bin-litter'], 17), near = new Vector3(10, 2, 10);
  s.run(2.5, near);
  expect(s.loose).toEqual(['lamp-park down', 'bin-litter down']);
  expect([...s.tile.hidden]).toEqual([1, 1]);
  s.run(0.5, new Vector3(400, 2, 10));
  expect(s.loose.slice(2).sort()).toEqual(['bin-litter up', 'lamp-park up']);
  expect([...s.tile.hidden]).toEqual([0, 0]);
  expect(s.world.bodies.len()).toBe(0);
});

it('a slow car does not move a lamp post, and heavy things never give way', () => {
  const s = scene(['lamp-park', 'transformer'], 2.2);
  s.run(8, new Vector3(10, 2, 10));
  expect(s.loose).toEqual([]);
  expect(s.statics.size).toBe(2);
  s.knock.dispose();
  expect(s.statics.size).toBe(0);
});
