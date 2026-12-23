import { describe, expect, it } from 'vitest';
import { Glider } from './glider.ts';
import { FLOAT, Swimmer } from './swimmer.ts';
import { DT, TestWorld } from './testing.ts';

const still = { x: 0, y: 0, z: 0, fast: false };

describe('swimmer', () => {
  it('comes to rest at the water line after a dive', async () => {
    const w = (await TestWorld.create()).walker(0, 1, 0), s = new Swimmer(w);
    w.velocity.y = -12;
    s.enter();
    for (let t = 0; t < 14; t += DT) s.step(DT, still, 0, -30);
    expect(w.position.y).toBeCloseTo(-FLOAT, 1);
    expect(Math.abs(w.velocity.y)).toBeLessThan(0.05);
    expect(s.under).toBe(false);
  });

  it('follows the waves', async () => {
    const w = (await TestWorld.create()).walker(0, -FLOAT, 0), s = new Swimmer(w);
    s.enter();
    let worst = 0;
    for (let t = 0; t < 20; t += DT) {
      const wave = Math.sin(t * 1.3) * 0.35;
      s.step(DT, still, wave, -30);
      if (t > 2) worst = Math.max(worst, Math.abs(w.position.y + FLOAT - wave));
    }
    expect(worst).toBeLessThan(0.2);
  });

  it('dives as long as it is asked to and stops at the bed', async () => {
    const w = (await TestWorld.create()).walker(0, -FLOAT, 0), s = new Swimmer(w);
    s.enter();
    for (let t = 0; t < 6; t += DT) s.step(DT, { ...still, y: -1 }, 0, -5);
    expect(s.under).toBe(true);
    expect(w.position.y).toBeCloseTo(-5, 1);
  });

  it('does not swim through a quay', async () => {
    const test = await TestWorld.create();
    test.box([0, -5, -8], [40, 12, 10]);
    const w = test.walker(0, -FLOAT, 0), s = new Swimmer(w);
    s.enter();
    for (let t = 0; t < 4; t += DT) s.step(DT, { ...still, z: -1, fast: true }, 0, -10);
    expect(w.position.z).toBeGreaterThan(-3);
    expect(w.position.z).toBeLessThan(-2.5);
  });
});

describe('glider', () => {
  const fly = async (steer: number, lean: number, seconds = 12) => {
    const w = (await TestWorld.create()).walker(0, 500, 0);
    w.velocity.y = -40;
    const g = new Glider(w, 0);
    for (let t = 0; t < seconds; t += DT) g.step(DT, steer, lean, null);
    return { w, g };
  };

  it('brakes the fall and carries forward', async () => {
    const { w } = await fly(0, 0);
    expect(w.velocity.y).toBeGreaterThan(-6);
    expect(-w.velocity.z).toBeGreaterThan(8);
    expect(w.position.y).toBeGreaterThan(400);
  });

  it('dives with a lean forward and brakes with a pull', async () => {
    const dive = (await fly(0, 1)).w.velocity, brake = (await fly(0, -1)).w.velocity;
    expect(dive.y).toBeLessThan(-8);
    expect(brake.y).toBeGreaterThan(-3.6);
    expect(-brake.z).toBeLessThan(5.5);
  });

  it('turns right with a lean to the right', async () => {
    const { g } = await fly(1, 0, 3);
    expect(g.yaw).toBeLessThan(-1.5);
    expect(g.bank).toBeLessThan(-0.3);
  });
});
