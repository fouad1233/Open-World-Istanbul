import { describe, expect, it, vi } from 'vitest';
import type { GameModule, ModuleManifest } from '@contracts';
import { Kernel, type ModuleSource } from './kernel.ts';
import { planModules } from './module-graph.ts';

const manifest = (id: string, extra: Partial<ModuleManifest> = {}): ModuleManifest => ({
  id, layer: 'gameplay', title: { tr: id, en: id }, summary: id, ...extra,
});
const source = (m: ModuleManifest, module: GameModule): ModuleSource => ({ manifest: m, load: async () => ({ default: module }) });
const quiet = { logLevel: 'error' as const };

describe('planModules', () => {
  it('starts providers before consumers', () => {
    const plan = planModules([manifest('b', { requires: ['render'] }), manifest('a', { provides: ['render'], order: 900 })]);
    expect(plan.order.map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('skips a module without its service, and everything that depended on it', () => {
    const plan = planModules([
      manifest('a', { provides: ['physics'], requires: ['render'] }),
      manifest('b', { requires: ['physics'] }),
      manifest('c'),
    ]);
    expect(plan.order.map((m) => m.id)).toEqual(['c']);
    expect(plan.skipped.map((s) => s.id).sort()).toEqual(['a', 'b']);
  });

  it('breaks cycles made of optional services', () => {
    const plan = planModules([
      manifest('a', { provides: ['player'], optional: ['vehicles'] }),
      manifest('b', { provides: ['vehicles'], optional: ['player'] }),
    ]);
    expect(plan.order).toHaveLength(2);
    expect(plan.skipped).toHaveLength(0);
  });

  it('"only" keeps the module and what it requires', () => {
    const plan = planModules([manifest('a', { provides: ['render'] }), manifest('b', { requires: ['render'] }), manifest('c')], { only: ['b'] });
    expect(plan.order.map((m) => m.id)).toEqual(['a', 'b']);
  });
});

describe('Kernel', () => {
  it('runs hooks in order with a fixed time step', async () => {
    const calls: string[] = [];
    const k = new Kernel([source(manifest('a'), {
      fixedUpdate: () => void calls.push('fixed'), physicsStep: () => void calls.push('physics'), postFixedUpdate: () => void calls.push('post'),
      update: () => void calls.push('update'), lateUpdate: () => void calls.push('late'), render: () => void calls.push('render'),
    })], quiet);
    await k.boot();
    k.step(1 / 60 + 1e-6);
    expect(calls).toEqual(['fixed', 'physics', 'post', 'update', 'late', 'render']);
  });

  it('keeps the game alive when a module fails to start', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const update = vi.fn();
    const k = new Kernel([
      source(manifest('bad'), { init: () => { throw new Error('boom'); } }),
      source(manifest('good'), { update }),
    ], quiet);
    await k.boot();
    k.step(0.016);
    expect(k.reports.get('bad')?.state).toBe('failed');
    expect(update).toHaveBeenCalledOnce();
  });

  it('switches a module off after repeated errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const dispose = vi.fn();
    const k = new Kernel([source(manifest('bad'), { update: () => { throw new Error('boom'); }, dispose })], quiet);
    await k.boot();
    for (let i = 0; i < 20; i++) k.step(0.016);
    expect(k.reports.get('bad')?.state).toBe('failed');
    expect(dispose).toHaveBeenCalledOnce();
  });

  it('lets others start while one waits, but never before the services they name', async () => {
    const seen: string[] = [], frame: string[] = [];
    let arrived = (): void => {};
    const file = new Promise<void>((r) => (arrived = r));
    const k = new Kernel([
      source(manifest('slow', { provides: ['world'], order: 1 }), { init: async () => { await file; seen.push('slow'); }, update: () => void frame.push('slow') }),
      source(manifest('needs', { optional: ['world'], order: 2 }), { init: () => void seen.push('needs'), update: () => void frame.push('needs') }),
      source(manifest('free', { order: 3 }), { init: () => { seen.push('free'); arrived(); }, start: () => void seen.push('start'), update: () => void frame.push('free') }),
    ], quiet);
    await k.boot();
    k.step(0.016);
    expect(seen).toEqual(['free', 'slow', 'needs', 'start']);
    expect(frame).toEqual(['slow', 'needs', 'free']);
  });

  it('while paused only modules that ask for it run', async () => {
    const world = vi.fn(), menu = vi.fn();
    const k = new Kernel([source(manifest('w'), { update: world }), source(manifest('m'), { runsWhilePaused: true, update: menu })], quiet);
    await k.boot();
    k.time.paused = true;
    k.step(0.016);
    expect(world).not.toHaveBeenCalled();
    expect(menu).toHaveBeenCalledOnce();
  });
});

it('skips screen refreshes that come too soon after the last picture', () => {
  let next: (now: number) => void = () => {};
  vi.stubGlobal('requestAnimationFrame', (f: (now: number) => void) => ((next = f), 1));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const kernel = new Kernel([], { ...quiet, minFrameMs: () => 14 }), step = vi.spyOn(kernel, 'step').mockImplementation(() => {}), start = performance.now();
  kernel.run();
  // A display with 120 pictures per second.
  for (let k = 1; k <= 24; k++) next(start + (k * 1000) / 120);
  expect(step).toHaveBeenCalledTimes(12);
  expect(step.mock.calls[3]![0]).toBeCloseTo(1 / 60, 4);
  kernel.halt();
  vi.unstubAllGlobals();
});
