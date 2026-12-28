import { beforeEach, describe, expect, it } from 'vitest';
import { Climb } from './ledge.ts';
import { FLOAT } from './swimmer.ts';
import { DT, TestWorld } from './testing.ts';
import type { Walker } from './walker.ts';
import { around, besides, findLanding, findWayOut } from './way-out.ts';

let t: TestWorld;
beforeEach(async () => {
  t = await TestWorld.create();
});
/** Land north of z = -1, its top `height` above the water. */
const quay = (height: number, more = 40): void => void t.box([0, height / 2 - 5, -1 - more / 2], [40, height + 10, more]);
const swimmer = (x = 0, z = 0): Walker => t.walker(x, -FLOAT, z);

/** Climbs and stands for a second. */
function out(w: Walker, yaw = 0): { y: number; z: number; seconds: number } | null {
  const ledge = findWayOut(w, yaw, 0);
  if (!ledge) return null;
  const c = new Climb(w, ledge);
  for (let i = 0; i < 600 && !c.step(DT); i++);
  t.run(w, 1);
  return { y: w.position.y, z: w.position.z, seconds: c.seconds };
}

describe('out of the water', () => {
  it.each([0, 0.4, 1.3, 1.9, 2.4, 4, 8])('onto a quay %f m high', (height) => {
    quay(height);
    const at = out(swimmer(0, -0.5))!;
    expect(at.y).toBeCloseTo(height, 1);
    expect(at.z).toBeLessThan(-1);
    expect(at.seconds).toBeLessThan(height > 3 ? 4 : 1.4);
  });

  it('needs a wall within reach and leaves what is higher than ten metres', () => {
    quay(1.3);
    expect(findWayOut(swimmer(0, 1), 0, 0)).toBeNull();
    expect(findWayOut(swimmer(0, -0.5), Math.PI, 0)).toBeNull();
    t.box([0, 10, -6], [40, 30, 10]);
    t.world.step();
    expect(findWayOut(swimmer(0, -0.5), 0, 0)).toBeNull();
  });

  it('only walls of the land are climbed higher than the arms reach', () => {
    t.physics.groups = () => 0x00010001;
    quay(4);
    expect(findWayOut(swimmer(0, -0.5), 0, 0)).toBeNull();
    expect(findWayOut(swimmer(0, -0.5), 0, 1.5)).not.toBeNull();
  });

  it('over a railing, on the edge or a step behind it, and not onto it', () => {
    quay(1.3);
    t.box([0, 1.8, -1.1], [10, 1, 0.1]);
    t.box([12, 1.8, -1.6], [10, 1, 0.1]);
    for (const [x, behind] of [[0, -1.15], [12, -1.65]] as const) {
      const at = out(swimmer(x, -0.5))!;
      expect(at.y).toBeCloseTo(1.3, 1);
      expect(at.z).toBeLessThan(behind);
    }
  });

  it('onto a pier whose deck hangs above the head, not underneath', () => {
    t.box([0, 1.05, -6], [8, 0.5, 10]);
    expect(out(swimmer(0, -0.5))!.y).toBeCloseTo(1.3, 1);
    // In the middle under the deck there is no way up.
    expect(findWayOut(swimmer(0, -6), 0, 0)).toBeNull();
    t.box([20, 3.4, -6], [8, 0.5, 10]);
    t.world.step();
    expect(findWayOut(swimmer(20, -0.5), 0, 0)).toBeNull();
  });

  it('round a coping that hangs over, past a bollard, under a canopy', () => {
    quay(1.5);
    t.box([0, 1.4, -1.1], [40, 0.3, 0.4]);
    t.box([0, 1.75, -1.3], [0.3, 0.5, 0.3]);
    t.box([10, 4, -4], [6, 0.1, 6]);
    expect(out(swimmer(0, -0.5))!.y).toBeCloseTo(1.5, 1);
    expect(out(swimmer(10, -0.5))!.y).toBeCloseTo(1.55, 1);
  });

  it('up a bank that is too steep to walk', () => {
    t.ramp(0.5, 56, 6);
    t.box([0, 0, -9], [8, 9.9, 12]);
    // Water two metres deep at the foot of the bank.
    const w = t.walker(0, 2 - FLOAT, 0.2), ledge = findWayOut(w, 0, 2)!, c = new Climb(w, ledge);
    while (!c.step(DT)) expect(w.position.y).toBeGreaterThan(0.3);
    t.run(w, 1);
    expect(w.position.y).toBeCloseTo(4.95, 1);
  });

  it('from a boat onto the quay, over a metre of water', () => {
    quay(1.8);
    const w = swimmer(0, 30), from = { x: 0, y: -FLOAT, z: 0.4 };
    expect(findLanding(w, from, 0, -1, 0)?.to.y).toBeCloseTo(1.8, 1);
    expect(findLanding(w, { ...from, z: 3 }, 0, -1, 0)).toBeNull();
    expect(findLanding(w, from, 0, 1, 0)).toBeNull();
  });

  it('looks ahead first and all round with the button', () => {
    expect(Array.from({ length: 5 }, (_, n) => besides(1, n))[0]).toBe(1);
    const all = Array.from({ length: 16 }, (_, n) => Math.round((((around(0, n) * 180) / Math.PI + 720) % 360) / 22.5));
    expect(all[0]).toBe(0);
    expect(new Set(all).size).toBe(16);
  });
});
