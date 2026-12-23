import { FloatType, Mesh, NodeMaterial, OrthographicCamera, PlaneGeometry, RenderTarget, RGBAFormat, type Node, type WebGPURenderer } from 'three/webgpu';
import { screenCoordinate, vec2, vec4 } from 'three/tsl';
import type { WaterSystem } from '../water-system.ts';
import { WaveNodes } from '../wave-nodes.ts';

const SIZE = 64;
/** Metres between two samples. */
const STEP = 1.7;

/** Draws the wave formula into a float picture and compares every pixel with `heightAt` and `normalAt`. */
export async function compareWaves(renderer: WebGPURenderer, water: WaterSystem): Promise<{ heightError: number; slopeError: number; highest: number }> {
  water.follow();
  const { origin } = water.bank, target = new RenderTarget(SIZE, SIZE, { type: FloatType, format: RGBAFormat, depthBuffer: false });
  const material = new NodeMaterial(), start = { x: -300, z: -60 };
  const local = screenCoordinate.xy.floor().mul(STEP).add(vec2(start.x - origin.x, start.z - origin.z)) as unknown as Node<'vec2'>;
  const gains = WaveNodes.gains(water.shared.map.seaNode(local).x as unknown as Node<'float'>);
  material.fragmentNode = vec4(water.shared.waves.surface(local, gains), 1) as unknown as Node;
  const quad = new Mesh(new PlaneGeometry(2, 2), material), old = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(quad, new OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(old);
  const pixels = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Float32Array;
  const run = (flip: boolean): { heightError: number; slopeError: number; highest: number } => {
    let heightError = 0, slopeError = 0, highest = 0;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const o = ((flip ? SIZE - 1 - j : j) * SIZE + i) * 4, x = start.x + i * STEP, z = start.z + j * STEP;
      const h = water.heightAt(x, z), n = water.normalAt(x, z);
      heightError = Math.max(heightError, Math.abs(pixels[o]! - h));
      slopeError = Math.max(slopeError, Math.abs(pixels[o + 1]! + n.x / n.y), Math.abs(pixels[o + 2]! + n.z / n.y));
      highest = Math.max(highest, h);
    }
    return { heightError, slopeError, highest };
  };
  target.dispose();
  // Row order of a read-back differs between WebGPU and WebGL.
  const a = run(false), b = run(true);
  return a.heightError < b.heightError ? a : b;
}
