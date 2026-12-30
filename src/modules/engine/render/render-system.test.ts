import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { WebGPURenderer } from 'three/webgpu';
import type { GameContext } from '@contracts';
import { PACE } from '@contracts/ext/pace.ts';
import { Automatic } from './automatic.ts';

/** No card, no page: what is tested is which news reaches the automatic quality, and what comes of it. */
const clock = { own: true, exact: true, full: true, begin: vi.fn(), end: vi.fn(async () => 5), unload: vi.fn() }, chain = { scale: 1, render: vi.fn(), dispose() {}, scenePass: { renderTarget: {} } };
const nothing = (): void => {};
vi.mock('./gpu.ts', async (real) => ({ ...(await real<typeof import('./gpu.ts')>()), createRenderer: async () => ({ renderer, gpu: { backend: 'webgpu', name: 'nvidia test', software: false, maxTextureSize: 16384, maxBufferSize: 1 } }) }));
vi.mock('./card-clock.ts', () => ({ CardClock: class { constructor() { return clock; } } }));
vi.mock('./post-chain.ts', () => ({ PostChain: class { constructor() { return chain; } } }));
vi.mock('./mirror.ts', () => ({ Mirror: class { update = nothing; dispose = nothing; } }));
vi.mock('./exposure-meter.ts', () => ({ ExposureMeter: class { update = nothing; dispose = nothing; } }));
vi.mock('./device-loss.ts', () => ({ showDeviceLoss: nothing }));

let renderer: WebGPURenderer, page: EventTarget;

async function start() {
  // It asks the page while it is loaded.
  const { RenderSystem } = await import('./render-system.ts');
  const services = new Map<string, unknown>(), settings: Record<string, unknown> = { quality: 'auto', fpsLimit: '30', renderScale: 1, fov: 60 };
  const off = (): (() => void) => nothing;
  return RenderSystem.create({
    params: new URLSearchParams(), time: { paused: false }, settings: { get: (k: string) => settings[k], all: () => settings }, log: () => ({ info: nothing }),
    events: { on: off, emit: nothing }, services: { tryGet: (n: string) => services.get(n) }, debug: { value: off, action: off, toggle: off, slider: off },
  } as unknown as GameContext);
}

beforeEach(() => {
  page = new EventTarget();
  let ratio = 0;
  renderer = {
    domElement: { width: 1, height: 1, remove: nothing }, info: { render: { drawCalls: 0, triangles: 0 }, memory: { geometries: 0 } }, shadowMap: {}, backend: {},
    getPixelRatio: () => ratio, setPixelRatio: vi.fn((r: number) => (ratio = r)), setSize: nothing, updateFrame: nothing, onDeviceLost: nothing, hasFeature: () => false, dispose: nothing,
  } as unknown as WebGPURenderer;
  const host = { clientWidth: 1440, clientHeight: 900, append: nothing };
  vi.stubGlobal('document', { getElementById: () => host, hasFocus: () => true });
  vi.stubGlobal('navigator', { hardwareConcurrency: 8, userAgent: '' });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: nothing, removeItem: nothing });
  vi.stubGlobal('ResizeObserver', class { observe = nothing; disconnect = nothing; });
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('removeEventListener', page.removeEventListener.bind(page));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('is busy while the card is measured, and no longer when it is lost', async () => {
  const system = await start();
  for (let i = 0; i < 5; i++) system.render(0.016);
  expect([system.busy, PACE.measuring]).toEqual([true, true]);
  renderer.onDeviceLost({} as never);
  expect([system.busy, PACE.measuring]).toEqual([false, false]);
  // Also when shaders were missing, which nobody builds any more.
  const early = await start();
  renderer.onDeviceLost({} as never);
  expect(early.busy).toBe(false);
});

it('tells the search when somebody closes the page, until it is disposed of', async () => {
  const leave = vi.spyOn(Automatic.prototype, 'leave'), system = await start();
  page.dispatchEvent(new Event('pagehide'));
  expect(leave).toHaveBeenCalledTimes(1);
  system.dispose();
  page.dispatchEvent(new Event('pagehide'));
  expect(leave).toHaveBeenCalledTimes(1);
});

it('a picture that fails does not leave the clock of the card open', async () => {
  const system = await start();
  chain.render.mockImplementationOnce(() => { throw new Error('one picture'); });
  clock.begin.mockClear();
  clock.end.mockClear();
  expect(() => system.render(0.016)).toThrow('one picture');
  expect([clock.begin.mock.calls.length, clock.end.mock.calls.length]).toEqual([1, 1]);
});

it('a window on another screen gets another canvas, although its size stays', async () => {
  const system = await start(), before = renderer.getPixelRatio();
  system.render(0.016);
  vi.stubGlobal('devicePixelRatio', 2);
  system.render(0.016);
  expect(renderer.getPixelRatio()).toBeGreaterThan(before);
});
