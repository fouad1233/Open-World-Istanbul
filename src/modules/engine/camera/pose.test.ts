import { Quaternion, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Follower, orient, Pose, viewDirection } from './pose.ts';
import { Shake } from './shake.ts';
import { Blend, Shot } from './stage-views.ts';
import { chaseFor } from './vehicle-view.ts';

describe('directions', () => {
  it('agree with each other', () => {
    for (const [yaw, pitch] of [[0, 0], [1.2, -0.4], [-2.8, 0.7]] as const) {
      const a = viewDirection(yaw, pitch, new Vector3()), b = new Vector3(0, 0, -1).applyQuaternion(orient(yaw, pitch, 0, new Quaternion()));
      expect(a.distanceTo(b)).toBeLessThan(1e-6);
    }
    expect(viewDirection(Math.PI / 2, 0, new Vector3()).x).toBeCloseTo(-1);
  });
});

describe('follower', () => {
  it('is close behind at a run and never beyond its leash', () => {
    const f = new Follower(), target = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 120; i++) {
      target.x += 7 / 60;
      f.follow(target, null, 15, 11, 0.55, 1 / 60);
    }
    expect(target.x - f.at.x).toBeGreaterThan(0.2);
    expect(target.x - f.at.x).toBeLessThanOrEqual(0.55 + 1e-6);
  });

  it('gives the same picture at 30 and at 120 frames', () => {
    const run = (hz: number): number => {
      const f = new Follower();
      f.follow({ x: 0, y: 0, z: 0 }, null, 15, 11, 5, 1 / hz);
      for (let i = 0; i < hz / 5; i++) f.follow({ x: 1, y: 0, z: 0 }, null, 15, 11, 5, 1 / hz);
      return f.at.x;
    };
    expect(run(30)).toBeCloseTo(run(120), 4);
  });

  it('has no delay on a train', () => {
    const f = new Follower(), target = { x: 0, y: 0, z: 0 };
    f.follow(target, null, 15, 11, 0.55, 1 / 60);
    for (let i = 0; i < 60; i++) {
      target.x += 0.4;
      f.follow(target, { x: 0.4, y: 0, z: 0 }, 15, 11, 0.55, 1 / 60);
    }
    expect(f.at.x).toBeCloseTo(target.x, 5);
  });

  it('jumps along with a teleport', () => {
    const f = new Follower();
    f.follow({ x: 0, y: 0, z: 0 }, null, 15, 11, 0.55, 1 / 60);
    expect(f.follow({ x: 900, y: 3, z: 0 }, null, 15, 11, 0.55, 1 / 60).x).toBe(900);
  });
});

describe('moves', () => {
  it('a blend begins at the old picture and ends at the new one', () => {
    const old = new Pose(), now = new Pose(), blend = new Blend();
    old.position.set(3, 1, 0);
    orient(1, 0.2, 0, old.quaternion);
    now.position.set(0, 2, 5);
    blend.start(old, now, 0.5);
    const first = new Pose().copy(now), last = new Pose().copy(now);
    blend.apply(first, 0);
    expect(first.position.distanceTo(old.position)).toBeLessThan(1e-6);
    expect(first.quaternion.angleTo(old.quaternion)).toBeLessThan(1e-3);
    blend.apply(last, 0.6);
    expect(last.position.distanceTo(now.position)).toBeLessThan(1e-6);
    expect(blend.active).toBe(false);
  });

  it('a shot goes from one place to the other and says when it is over', async () => {
    const shot = new Shot({ from: [0, 5, 0], to: [10, 5, 0], lookFrom: [0, 0, -20], lookTo: [10, 0, -20], seconds: 2 }), pose = new Pose();
    shot.update(0, 50, pose);
    expect(pose.position.x).toBeCloseTo(0);
    expect(shot.update(1, 50, pose)).toBe(true);
    expect(pose.position.x).toBeCloseTo(5);
    expect(shot.update(1.1, 50, pose)).toBe(false);
    expect(pose.position.x).toBeCloseTo(10);
    await shot.done;
  });

  it('a shake fades away completely', () => {
    const shake = new Shake(), p = new Vector3(), q = new Quaternion();
    shake.add(1, 0.5);
    shake.apply(p, q, 1 / 60);
    expect(p.length()).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) shake.apply(p, q, 1 / 60);
    p.set(0, 0, 0);
    shake.apply(p, q, 1 / 60);
    expect(p.length()).toBe(0);
  });

  it('flies as far away as the vehicle is long', () => {
    const far = (length: number, height: number, kind = 'car'): number => chaseFor({ def: { kind, dimensions: { length, width: 2, height } } } as never, false).distance;
    expect(far(1.7, 1.1, 'bicycle')).toBeGreaterThan(3);
    expect(far(4.4, 1.45)).toBeGreaterThan(5.5);
    expect(far(4.4, 1.45)).toBeLessThan(7.5);
    expect(far(12, 3)).toBeGreaterThan(11);
    expect(far(70, 14, 'boat')).toBeLessThan(75);
  });
});
