import { beforeEach, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, TestWorld } from './testing.ts';
import { findLedge, Climb } from './ledge.ts';
import { rotate } from './walker.ts';

let w: TestWorld;
beforeEach(async () => {
  w = await TestWorld.create();
});
const north = { x: 0, z: -1 };

describe('on flat ground', () => {
  it('is at full speed after a tenth of a second and stops as fast', () => {
    w.floor();
    const p = w.walker();
    w.run(p, 0.1, north);
    expect(p.speed).toBeGreaterThan(3.9);
    const z = p.position.z;
    w.run(p, 0.2);
    expect(p.speed).toBe(0);
    expect(z - p.position.z).toBeLessThan(0.3);
    expect(p.position.y).toBeCloseTo(0, 3);
  });

  it('turns round in less than a sixth of a second', () => {
    w.floor();
    const p = w.walker();
    w.run(p, 0.5, north);
    w.run(p, 0.16, { x: 0, z: 1 });
    expect(p.velocity.z).toBeGreaterThan(3.5);
  });

  it('jumps well over half a metre high and lands', () => {
    w.floor();
    const p = w.walker();
    p.jump();
    let top = 0, landed = 0;
    w.run(p, 1, {}, () => {
      top = Math.max(top, p.position.y);
      landed ||= p.landed;
    });
    expect(top).toBeGreaterThan(0.6);
    expect(top).toBeLessThan(0.8);
    expect(landed).toBeGreaterThan(4);
    expect(p.grounded).toBe(true);
  });
});

describe('stairs and kerbs', () => {
  for (const [name, speed] of [['walking', 1.6], ['running', 4], ['sprinting', 7]] as const) {
    it(`goes up 17 cm steps ${name}, without losing speed`, () => {
      w.floor();
      w.stairs(-2, 0.17, 0.29, 12);
      const p = w.walker();
      let rise = 0, last = 0;
      w.run(p, 5 / speed, { ...north, speed }, () => {
        rise = Math.max(rise, p.position.y - last);
        last = p.position.y;
        expect(p.grounded).toBe(true);
      });
      expect(-p.position.z).toBeGreaterThan(5 - (speed * speed) / 84 - 0.1);
      w.run(p, 4 / speed, { ...north, speed });
      expect(p.position.y).toBeCloseTo(12 * 0.17, 2);
      expect(rise).toBeLessThan(0.18);
    });
  }

  it('goes down again without flying', () => {
    w.floor();
    w.stairs(-2, 0.17, 0.29, 12);
    const p = w.walker(0, 2.04, -7);
    let air = 0;
    w.run(p, 2.5, { x: 0, z: 1, speed: 4 }, () => {
      if (!p.grounded) air++;
    });
    expect(p.position.y).toBeCloseTo(0, 2);
    expect(air).toBe(0);
  });

  it('steps on a 40 cm block but not on a 60 cm block', () => {
    w.floor();
    w.box([0, 0.2, -3], [2, 0.4, 2]);
    w.box([10, 0.3, -3], [2, 0.6, 2]);
    const a = w.walker(), b = w.walker(10);
    w.run(a, 0.75, north);
    w.run(b, 0.75, north);
    expect(a.position.y).toBeCloseTo(0.4, 2);
    expect(b.position.y).toBeCloseTo(0, 2);
    expect(b.position.z).toBeGreaterThan(-1.75);
  });
});

describe('slopes', () => {
  it('walks up 30 degrees and stands still on it', () => {
    w.floor();
    w.ramp(-2, 30);
    const p = w.walker();
    w.run(p, 2, north);
    expect(p.position.y).toBeGreaterThan(2.5);
    const { x, y, z } = p.position;
    const ground = (-z - 2) * Math.tan(Math.PI / 6);
    expect(y).toBeCloseTo(ground, 1);
    w.run(p, 1);
    const still = { ...p.position };
    w.run(p, 1);
    expect(Math.hypot(p.position.x - still.x, p.position.y - still.y, p.position.z - still.z)).toBeLessThan(0.001);
    expect(Math.abs(still.x - x)).toBeLessThan(0.01);
  });

  it('cannot walk up 50 degrees', () => {
    w.floor();
    w.ramp(-2, 50);
    const p = w.walker();
    w.run(p, 3, { ...north, speed: 7 });
    expect(p.position.y).toBeLessThan(0.15);
    // Along the foot of the slope the way is free.
    w.run(p, 0.5, { x: Math.SQRT1_2, z: -Math.SQRT1_2 });
    expect(p.position.x).toBeGreaterThan(0.8);
  });

  it('slides down 50 degrees', () => {
    w.floor();
    w.ramp(-2, 50);
    const p = w.walker(0, 8 * Math.tan((50 * Math.PI) / 180) + 0.1, -10);
    w.run(p, 0.6);
    expect(p.sliding || !p.grounded).toBe(true);
    w.run(p, 3);
    expect(p.position.y).toBeLessThan(0.1);
    expect(p.grounded).toBe(true);
  });

  it('runs down 30 degrees without taking off', () => {
    w.floor();
    w.ramp(-2, 30);
    const p = w.walker(0, 10 * Math.tan(Math.PI / 6) + 0.05, -12);
    let air = 0;
    w.run(p, 1, { x: 0, z: 1, speed: 7 }, () => {
      if (!p.grounded) air++;
    });
    expect(air).toBe(0);
  });
});

describe('walls', () => {
  it('stops at a wall and slides along it', () => {
    w.floor();
    w.box([0, 2, -3], [20, 4, 0.2]);
    const p = w.walker();
    w.run(p, 1, { ...north, speed: 7 });
    expect(p.position.z).toBeGreaterThan(-2.63);
    expect(p.position.z).toBeLessThan(-2.55);
    w.run(p, 1, { x: Math.SQRT1_2, z: -Math.SQRT1_2 });
    expect(p.position.x).toBeGreaterThan(2);
    expect(p.position.z).toBeGreaterThan(-2.63);
  });

  it('does not stick when it walks exactly along a wall it has touched', () => {
    for (let k = 0; k < 14; k++) for (const lean of [0, 0.001, 0.02]) {
      const s = new TestWorld(), degrees = k * 26, a = (degrees * Math.PI) / 180, [nx, nz] = [Math.sin(a), Math.cos(a)], c = Math.cos(lean), d = Math.sin(lean);
      s.floor();
      s.box([-nx * 1.5, 5, -nz * 1.5], [60, 12, 1], { axis: 'y', degrees });
      const w = s.walker();
      s.run(w, 0.4, { x: -nx, z: -nz, speed: 4.1 });
      const { x, z } = w.position;
      s.run(w, 1, { x: nz * c - nx * d, z: -nx * c - nz * d, speed: 4.1 });
      expect(Math.hypot(w.position.x - x, w.position.z - z), `wall ${degrees}, ${lean}`).toBeGreaterThan(3.7);
      s.world.free();
    }
  });

  it('comes to rest in a corner without trembling or slipping through', () => {
    w.floor();
    w.box([0, 2, -3], [20, 4, 0.2]);
    w.box([3, 2, 0], [0.2, 4, 20], { axis: 'y', degrees: 25 });
    const p = w.walker();
    w.run(p, 3, { x: 0.8, z: -0.6, speed: 7 });
    const { x, z } = p.position;
    let moved = 0;
    w.run(p, 1, { x: 0.8, z: -0.6, speed: 7 }, () => (moved = Math.max(moved, Math.hypot(p.position.x - x, p.position.z - z))));
    expect(moved).toBeLessThan(0.02);
    expect(z).toBeGreaterThan(-2.63);
  });

  it('is pushed out of something that closes in', () => {
    w.floor();
    const door = w.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(-2, 1, 0));
    w.box([0, 0, 0], [0.4, 2, 2], undefined, door);
    const p = w.walker();
    w.drive = (t) => door.setNextKinematicTranslation({ x: -2 + Math.min(3, t), y: 1, z: 0 });
    w.run(p, 3.5);
    expect(p.position.x).toBeGreaterThan(1.4);
  });
});

describe('gaps, ledges and ceilings', () => {
  it('runs across a 25 cm gap and falls into a 1.5 m gap', () => {
    w.box([0, -0.5, 5], [10, 1, 12]);
    w.box([0, -0.5, -6.25], [10, 1, 10]);
    w.floor(-5);
    const p = w.walker(0, 0, 3);
    w.run(p, 1.4, north);
    expect(p.position.y).toBeGreaterThan(-0.05);
    expect(p.position.z).toBeLessThan(-1.5);
    const q = new TestWorld();
    q.box([0, -0.5, 5], [10, 1, 12]);
    q.box([0, -0.5, -7.5], [10, 1, 10]);
    q.floor(-5);
    const r = q.walker(0, 0, 1);
    q.run(r, 2.5, { ...north, speed: 1.5 });
    expect(r.position.y).toBeCloseTo(-5, 1);
  });

  it('does not pass or stand up under a low ceiling, but crouches through', () => {
    w.floor();
    w.box([0, 1.4 + 0.5, -4], [6, 1, 4]);
    const p = w.walker();
    w.run(p, 1.5, north);
    expect(p.position.z).toBeGreaterThan(-1.8);
    expect(p.crouch(true)).toBe(true);
    w.run(p, 0.5, north);
    expect(p.position.z).toBeLessThan(-3);
    expect(p.crouch(false)).toBe(false);
    w.run(p, 1.5, north);
    expect(p.crouch(false)).toBe(true);
    expect(p.position.y).toBeCloseTo(0, 2);
  });

  it('jumps and falls beside walls of every direction without hanging on them', () => {
    // Thin shells like the houses of the map: here a step along the wall is easily taken for a hit.
    for (let k = 0; k < 36; k++) {
      const s = new TestWorld(), a = (k * 10.3 * Math.PI) / 180, [nx, nz] = [Math.sin(a), Math.cos(a)];
      s.floor();
      const corner = (u: number, y: number): number[] => [-nx * 1.5 + nz * u, y, -nz * 1.5 - nx * u];
      s.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array([corner(-9, -1), corner(9, -1), corner(9, 12), corner(-9, 12)].flat()), new Uint32Array([0, 1, 2, 0, 2, 3])));
      const w = s.walker(), wish = { x: -nx, z: -nz, speed: 5.2 };
      s.run(w, 0.6, wish);
      w.jump(4.6);
      let top = 0, fastest = 0;
      s.run(w, 1.3, wish, () => {
        top = Math.max(top, w.position.y);
        fastest = Math.min(fastest, w.velocity.y);
      });
      expect(top, `wall ${k}`).toBeGreaterThan(0.7); // 4.6 m/s reach 0.72 m in the open.
      expect(w.grounded, `wall ${k}`).toBe(true);
      expect(fastest, `wall ${k}`).toBeGreaterThan(-5.5);
      s.world.free();
    }
  });

  it('stands and walks level on a deck and along a wall of a kilometre', () => {
    // Shape casts of Rapier are up to 15 cm wrong on things of this size: feet are put right by a ray, the distance to the wall may vary a little.
    w.box([0, -1, 0], [1200, 2, 1200]);
    w.box([-1.5, 5, 0], [1, 10, 1200]);
    const b = w.walker(0.3, 0, 100);
    let low = 0, high = 0, near = 9, far = 0;
    w.run(b, 10, { x: -0.5, z: -0.86, speed: 6 }, (t) => {
      low = Math.min(low, b.position.y);
      high = Math.max(high, b.position.y);
      if (t < 1) return;
      near = Math.min(near, b.position.x + 1);
      far = Math.max(far, b.position.x + 1);
    });
    expect(low).toBeGreaterThan(-0.004);
    expect(high).toBeLessThan(0.004);
    expect(near).toBeGreaterThan(0.2);
    expect(far).toBeLessThan(0.4);
  });

  it('bumps the head and falls back', () => {
    w.floor();
    w.box([0, 2.1 + 0.5, 0], [6, 1, 6]);
    const p = w.walker();
    p.jump();
    let top = 0;
    w.run(p, 0.6, {}, () => (top = Math.max(top, p.position.y)));
    expect(top).toBeLessThan(0.33);
    expect(p.grounded).toBe(true);
  });
});

describe('moving ground', () => {
  it('stands still on a platform that starts, turns and stops', () => {
    w.floor(-3);
    const deck = w.platform([20, 1, 20], [0, 0, 0]);
    const p = w.walker(3, 0, 2);
    const q = { x: 0, y: 0, z: 0, w: 1 };
    let t0 = 0;
    w.drive = () => {
      t0 += DT;
      const turn = 0.2 * t0;
      Object.assign(q, { y: Math.sin(turn / 2), w: Math.cos(turn / 2) });
      deck.setNextKinematicTranslation({ x: 6 * t0 * t0, y: Math.sin(t0) * 0.5, z: -8 * t0 });
      deck.setNextKinematicRotation(q);
    };
    w.run(p, 4);
    const t = deck.translation(), local = rotate({ x: p.position.x - t.x, y: p.position.y - t.y, z: p.position.z - t.z }, { x: 0, y: -q.y, z: 0, w: q.w }, { x: 0, y: 0, z: 0 });
    expect(local.x).toBeCloseTo(3, 1);
    expect(local.z).toBeCloseTo(2, 1);
    expect(local.y).toBeCloseTo(0, 2);
    expect(p.speed).toBeLessThan(0.01);
    expect(p.carried.z).toBeLessThan(-7);
  });

  it('keeps the speed of a train when jumping, lands at the same place in the wagon', () => {
    w.floor(-3);
    const deck = w.platform([10, 1, 200], [0, 0, 0]);
    const p = w.walker();
    w.drive = (t) => deck.setNextKinematicTranslation({ x: 0, y: 0, z: -20 * t });
    w.run(p, 1);
    const before = p.position.z - deck.translation().z;
    p.jump();
    w.run(p, 0.3);
    expect(p.grounded).toBe(false);
    w.run(p, 0.7);
    expect(p.grounded).toBe(true);
    expect(p.position.z - deck.translation().z).toBeCloseTo(before, 0);
    expect(p.speed).toBeLessThan(0.05);
  });

  it('walks off the train and rolls with its speed', () => {
    w.floor(-1);
    const deck = w.platform([4, 1, 200], [0, 0, 0]);
    const p = w.walker();
    w.drive = (t) => deck.setNextKinematicTranslation({ x: 0, y: 0, z: -10 * t });
    w.run(p, 0.8, { x: 1, z: 0 });
    expect(p.velocity.z).toBeLessThan(-5);
  });
});

it('gives light things a push', () => {
  w.floor();
  const crate = w.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.5, -2));
  w.world.createCollider(RAPIER.ColliderDesc.cuboid(0.4, 0.5, 0.4).setDensity(30), crate);
  const p = w.walker();
  w.run(p, 2, north);
  expect(crate.translation().z).toBeLessThan(-3);
});

describe('climbing', () => {
  const climb = (p: ReturnType<TestWorld['walker']>, reach: number): boolean => {
    const ledge = findLedge(p, 0, -1, reach);
    if (!ledge) return false;
    const c = new Climb(p, ledge);
    for (let i = 0; i < 120 && !c.step(DT); i++);
    w.run(p, 0.1);
    return true;
  };

  it('gets onto a wall of 1.2 m, not onto one of 2.5 m', () => {
    w.floor();
    w.box([0, 0.6, -1.5], [4, 1.2, 2]);
    w.box([10, 1.25, -1.5], [4, 2.5, 2]);
    const a = w.walker(), b = w.walker(10);
    expect(climb(a, 1.5)).toBe(true);
    expect(a.position.y).toBeCloseTo(1.2, 2);
    expect(a.grounded).toBe(true);
    expect(climb(b, 1.5)).toBe(false);
  });

  it('gets over a thin wall and does not climb into a room without height', () => {
    w.floor();
    w.box([0, 0.5, -0.6], [4, 1, 0.1]);
    w.box([10, 0.5, -1.5], [4, 1, 2]);
    w.box([10, 2, -1.5], [4, 1, 2]);
    const a = w.walker(), b = w.walker(10);
    expect(climb(a, 1.5)).toBe(true);
    w.run(a, 0.5, north);
    expect(a.position.z).toBeLessThan(-0.9);
    expect(a.position.y).toBeCloseTo(0, 1);
    expect(climb(b, 1.5)).toBe(false);
  });
});
