import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DirectionalLight, Mesh, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry, RenderTarget, Scene, WebGPURenderer } from 'three/webgpu';
import { keepBooks } from './bookkeeping.ts';
import { ShaderGate } from './shader-gate.ts';

/** Takes every order and does nothing. */
const thing = (own: Record<string, unknown> = {}): unknown =>
  new Proxy(own, { get: (o, k) => (k in o ? o[k as string] : k === 'then' || typeof k === 'symbol' ? undefined : () => thing()) });

const flags = new Proxy({}, { get: () => 1 });

beforeEach(() => {
  vi.stubGlobal('navigator', { gpu: { getPreferredCanvasFormat: () => 'bgra8unorm' } });
  for (const name of ['GPUBufferUsage', 'GPUTextureUsage', 'GPUMapMode']) vi.stubGlobal(name, flags);
  vi.stubGlobal('GPURenderBundleEncoder', class {});
  vi.stubGlobal('self', { requestAnimationFrame: () => 1, cancelAnimationFrame() {} });
  // Every look at the clock is 10 ms later: after one new shader the time of a picture is used up.
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (clock += 10));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** three.js itself in front of a card that is none, with a sun and one material for all roofs. */
async function city() {
  const device = thing({ features: new Set(['core-features-and-limits']), limits: {}, lost: new Promise(() => {}), queue: thing(), popErrorScope: async () => null, createRenderPipelineAsync: async () => thing() }) as GPUDevice;
  const canvas = { width: 1, height: 1, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => thing() };
  const renderer = new WebGPURenderer({ device, canvas: canvas as unknown as HTMLCanvasElement });
  await renderer.init();
  keepBooks(renderer);
  const gate = new ShaderGate(renderer), scene = new Scene(), camera = new PerspectiveCamera(), target = new RenderTarget(8, 8), roofs = new MeshStandardNodeMaterial();
  camera.position.z = 5;
  scene.add(new DirectionalLight());
  const add = (material = roofs, order = 0): Mesh => {
    const mesh = new Mesh(new PlaneGeometry(), material);
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const picture = (): void => {
    renderer.setRenderTarget(target);
    gate.open();
    renderer.render(scene, camera);
    gate.close();
  };
  const { _objects: records } = renderer as unknown as { _objects: { _renderObjects: Set<{ object: Mesh; getNodeBuilderState(): { fragmentShader: string } }> } };
  return { add, picture, gate, shader: (of: Mesh) => [...records._renderObjects].find((r) => r.object === of)?.getNodeBuilderState().fragmentShader, scene };
}

it('a roof that leaves before its turn has come does not take the sun from all others', async () => {
  const quiet = await city(), alone = quiet.add();
  quiet.picture();
  const right = quiet.shader(alone)!;
  expect(right).toContain('directDiffuse');

  const { add, picture, gate, shader, scene } = await city();
  // Something else uses up the time of the first picture, so the roof is left out of it.
  add(new MeshStandardNodeMaterial({ flatShading: true }), -1);
  const early = add();
  picture();
  expect(gate.compiling).toBeGreaterThan(0);
  early.geometry.dispose();
  scene.remove(early);
  const late = add();
  for (let i = 0; i < 3; i++) picture();
  expect(shader(late)).toBe(right);
});
