import { describe, expect, it } from 'vitest';
import { Matrix4, PerspectiveCamera, Vector3, Vector4, WebGPUCoordinateSystem, WebGLCoordinateSystem } from 'three/webgpu';
import { layNearPlane, mirrorCamera, planeInView, planeThrough, type DepthKind } from './mirror-math.ts';

const SEA = new Vector4(0, 1, 0, 0);
const camera = new PerspectiveCamera(60, 1.7, 0.1, 40000);
camera.position.set(120, 8, -40);
camera.lookAt(300, 20, -400);
camera.updateMatrixWorld();

describe('camera in the mirror', () => {
  const m = mirrorCamera(camera.matrixWorld, SEA, new Matrix4());
  it('stands below the water and is a turn, not a mirror', () => {
    expect(new Vector3().setFromMatrixPosition(m).toArray()).toEqual([120, -8, -40]);
    expect(m.determinant()).toBeCloseTo(1, 9);
  });
  it('sees a tower where the water shows it', () => {
    const p = new Vector3(260, 30, -300), eye = camera.position, t = eye.y / (eye.y + p.y);
    const onWater = new Vector3(eye.x + (p.x - eye.x) * t, 0, eye.z + (p.z - eye.z) * t), into = camera.projectionMatrix.clone().multiply(m.clone().invert());
    const a = p.clone().applyMatrix4(into), b = onWater.applyMatrix4(into);
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.y).toBeCloseTo(b.y, 6);
  });
  it('works for a street that climbs', () => {
    const plane = planeThrough(10, 20, 0, -1, 5, 3, 4, 3.5, new Vector4());
    for (const [x, y, z] of [[10, 3, 20], [10, 4, 15], [15, 3.5, 20]] as const) expect(x * plane.x + y * plane.y + z * plane.z).toBeCloseTo(plane.w, 9);
  });
});

describe('near plane in the water', () => {
  const m = mirrorCamera(camera.matrixWorld, SEA, new Matrix4()), view = m.clone().invert(), plane = planeInView(m, SEA, new Vector4());
  for (const kind of ['reversed', 'zero-to-one', 'minus-one-to-one'] as DepthKind[]) it(`cuts at the water and orders what is above it: ${kind}`, () => {
    const p = new Matrix4().makePerspective(-0.1, 0.1, 0.06, -0.06, 0.1, 40000, kind === 'minus-one-to-one' ? WebGLCoordinateSystem : WebGPUCoordinateSystem, kind === 'reversed');
    layNearPlane(p, plane, kind);
    const depth = (x: number, y: number, z: number): number => {
      const v = new Vector4(x, y, z, 1).applyMatrix4(view).applyMatrix4(p);
      return v.z / v.w;
    };
    const near = kind === 'reversed' ? 1 : kind === 'zero-to-one' ? 0 : -1, far = kind === 'reversed' ? 0 : 1, sign = Math.sign(far - near);
    expect(depth(200, 0, -200)).toBeCloseTo(near, 6);
    expect((depth(200, -1, -200) - near) * sign).toBeLessThan(0);
    // Along one ray, farther is deeper, and nothing up to 20 km is lost behind the far plane.
    const eye = new Vector3().setFromMatrixPosition(m), way = new Vector3(180, 25, -360).normalize();
    let last = near;
    for (const d of [200, 400, 1000, 4000, 20000]) {
      const at = eye.clone().addScaledVector(way, d), now = depth(at.x, at.y, at.z);
      expect((now - last) * sign).toBeGreaterThan(0);
      expect((far - now) * sign).toBeGreaterThanOrEqual(0);
      last = now;
    }
  });
});
