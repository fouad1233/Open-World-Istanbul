import { PerspectiveCamera, Vector4, WebGLCoordinateSystem, WebGPUCoordinateSystem } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { fitCamera } from './gpu.ts';

describe('fitCamera', () => {
  const depthAt = (camera: PerspectiveCamera, metres: number): number => {
    const p = new Vector4(0, 0, -metres, 1).applyMatrix4(camera.projectionMatrix);
    return p.z / p.w;
  };

  it('turns the depth around before the first picture, so that near things win', () => {
    const camera = new PerspectiveCamera(60, 1.6, 0.1, 60000);
    fitCamera(camera, { coordinateSystem: WebGPUCoordinateSystem, reversedDepthBuffer: true });
    expect(depthAt(camera, 0.1)).toBeCloseTo(1, 5);
    expect(depthAt(camera, 10)).toBeGreaterThan(depthAt(camera, 20));
    expect(depthAt(camera, 60000)).toBeCloseTo(0, 5);
    // What three.js looks at when it first draws: nothing is left for it to change, so the lens found before is the lens put back.
    expect([camera.reversedDepth, camera.coordinateSystem]).toEqual([true, WebGPUCoordinateSystem]);
  });

  it('leaves the usual depth on WebGL2', () => {
    const camera = new PerspectiveCamera(60, 1.6, 0.3, 60000);
    fitCamera(camera, { coordinateSystem: WebGLCoordinateSystem, reversedDepthBuffer: false });
    expect(depthAt(camera, 0.3)).toBeCloseTo(-1, 5);
    expect(depthAt(camera, 60000)).toBeCloseTo(1, 5);
  });
});
