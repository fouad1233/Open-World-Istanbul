import { describe, expect, it } from 'vitest';
import { Matrix4, PerspectiveCamera, Vector3, Vector4 } from 'three/webgpu';
import { Eye, halton, ROUND, shift, SHIFTS } from './steady-math.ts';
import { Movers } from './movers.ts';

const camera = (x = 0, yaw = 0, fov = 62): PerspectiveCamera => {
  const c = new PerspectiveCamera(fov, 1.6, 0.1, 60000);
  c.position.set(x, 1.7, 0);
  c.rotation.y = yaw;
  c.updateMatrixWorld();
  return c;
};

describe('where the camera looks inside a pixel', () => {
  it('spreads evenly and has its middle in the middle', () => {
    expect(halton(1, 2)).toBe(0.5);
    expect(halton(5, 3)).toBeCloseTo(7 / 9);
    const [x, y] = [0, 1].map((i) => SHIFTS.reduce((sum, s) => sum + s[i]!, 0) / ROUND);
    expect(Math.abs(x!)).toBeLessThan(0.05);
    expect(Math.abs(y!)).toBeLessThan(0.05);
    // Every quarter of the pixel is looked at.
    for (const [right, low] of [[0, 0], [0, 1], [1, 0], [1, 1]]) expect(SHIFTS.filter(([a, b]) => (a >= 0 ? 1 : 0) === right && (b >= 0 ? 1 : 0) === low).length).toBeGreaterThanOrEqual(3);
  });

  it('moves the picture by that part of a pixel, near and far', () => {
    const c = camera(), straight = c.projectionMatrix.clone();
    shift(c.projectionMatrix, 0.25, -0.5, 1000, 600);
    for (const z of [-1, -40, -5000]) {
      const at = (m: Matrix4): Vector4 => new Vector4(z * 0.1, z * -0.05, z, 1).applyMatrix4(m), a = at(straight), b = at(c.projectionMatrix);
      // Whatever stood a quarter of a pixel right of the middle of a pixel is in its middle now.
      expect((b.x / b.w - a.x / a.w) * 500).toBeCloseTo(-0.25);
      expect((b.y / b.w - a.y / a.w) * 300).toBeCloseTo(-0.5);
      expect(b.z / b.w).toBeCloseTo(a.z / a.w);
    }
  });
});

describe('a cut', () => {
  it('is a teleport, another view or another lens, and nothing that moves on', () => {
    const eye = new Eye();
    eye.follow(camera());
    let cuts = 0;
    // From standing to an aeroplane: three times as fast from one picture to the next is still a movement.
    for (let i = 0, x = 0, v = 0.1; i < 40; i++, x += v, v = Math.min(9, v * 1.4)) cuts += eye.follow(camera(x)) ? 1 : 0;
    expect(cuts).toBe(0);
    expect(eye.follow(camera(5000))).toBe(true);
    expect(eye.follow(camera(5000))).toBe(false);
    expect(eye.follow(camera(5000, 0.3))).toBe(false);
    expect(eye.follow(camera(5000, 1.4))).toBe(true);
    expect(eye.follow(camera(5000, 1.4, 60))).toBe(false);
    expect(eye.follow(camera(5000, 1.4, 30))).toBe(true);
    expect(eye.follow(camera(5005, 1.4, 30))).toBe(true);
  });
});

describe('movers', () => {
  const car = (x: number, yaw = 0): never => ({ position: { x, y: 0, z: -10 }, yaw, def: { kind: 'car', dimensions: { length: 4.4, width: 1.8, height: 1.4 } } }) as never;
  it('find where a point of a car was one picture ago', () => {
    const movers = new Movers(), all = new Set<never>(), service = { all } as never, c = camera(), view = new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), moving = car(0) as { position: { x: number }; yaw: number }, parked = car(6);
    all.add(moving as never).add(parked);
    movers.look(service, null, c.position);
    expect((movers.arrange(view, view, c.matrixWorld), movers.count)).toBe(0);
    moving.position.x = 0.5;
    movers.look(service, null, c.position);
    movers.arrange(view, view, c.matrixWorld);
    // The parked one stands with the houses.
    expect(movers.count).toBe(1);
    const point = new Vector3(0.9, 1, -9).applyMatrix4(c.matrixWorldInverse), inside = new Vector4(point.x, point.y, point.z, 1).applyMatrix4(movers.toBox[0]!), then = new Vector4(point.x, point.y, point.z, 1).applyMatrix4(movers.toPast[0]!);
    expect(Math.max(Math.abs(inside.x), Math.abs(inside.y), Math.abs(inside.z))).toBeLessThan(1);
    const truth = new Vector4(0.4, 1, -9, 1).applyMatrix4(view);
    expect(then.x / then.w).toBeCloseTo(truth.x / truth.w);
    expect(then.y / then.w).toBeCloseTo(truth.y / truth.w);
    // Whoever was out of sight has no past.
    movers.look({ all: new Set() } as never, null, c.position);
    movers.look(service, null, c.position);
    movers.arrange(view, view, c.matrixWorld);
    expect(movers.count).toBe(0);
  });
});
