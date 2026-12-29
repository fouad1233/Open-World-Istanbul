import { beforeEach, expect, it, vi } from 'vitest';
import type { GameContext } from '@contracts';
import { PACE } from '@contracts/ext/pace.ts';

vi.mock('./screen.ts', () => ({ LoadingScreen: class { say(): void {} progress(): void {} update(): void {} close(): void {} } }));
const { default: loading } = await import('./index.ts');

let now = 0;
const render = { busy: true, compiling: 0 }, world = { isReady: () => false };

/** The module in front of a page that is none. `run` = pictures of half a second until the cover opens; tells how many seconds that took. */
function game() {
  const heard = new Map<string, () => void>(), services = new Map<string, unknown>([['ui', {}], ['render', render], ['world', world], ['player', { position: { x: 0, z: 0 } }]]);
  const on = (name: string, f: () => void): (() => void) => (heard.set(name, f), () => {});
  loading.init({
    params: new URLSearchParams(), events: { on, once: on }, services: { get: (n: string) => services.get(n), tryGet: (n: string) => services.get(n), provide: (n: string, s: unknown) => services.set(n, s) },
  } as unknown as GameContext);
  const cover = services.get('loading') as { visible: boolean };
  return {
    ready: () => heard.get('kernel:ready')!(),
    run(most: number): number {
      const from = now;
      while (cover.visible && now - from < most * 1000) {
        now += 500;
        loading.update(0.1);
      }
      return cover.visible ? Infinity : (now - from) / 1000;
    },
  };
}

beforeEach(() => {
  now = 0;
  Object.assign(render, { busy: true, compiling: 0 });
  PACE.measuring = false;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});

it('the cover waits longer for a street the card is to be measured with than for any other', () => {
  const known = game();
  known.ready();
  expect(known.run(400)).toBe(60);
  PACE.measuring = true;
  const first = game();
  first.ready();
  expect(first.run(400)).toBe(240);
});

it('the seconds in which the modules start do not count', () => {
  const slow = game();
  now = 50000;
  slow.ready();
  expect(slow.run(400)).toBe(60);
});

it('a street that is missing keeps the cover, although the picture is calm', () => {
  render.busy = false;
  const g = game();
  g.ready();
  expect(g.run(400)).toBe(60);
  world.isReady = () => true;
  const there = game();
  there.ready();
  expect(there.run(400)).toBeLessThan(7);
});
