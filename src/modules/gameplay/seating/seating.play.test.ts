import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameModule, ModuleManifest } from '@contracts';
import '@contracts/ext/spots.ts';
import { Kernel, type ModuleSource } from '@core';
import { furnish, PIECES } from './dev/furniture.ts';

/** The real player, physics, interaction and seating without a picture; the keys are pressed by the test. */
const USED = ['physics', 'player', 'interaction', 'seating'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const DT = 1 / 30;

const keys = { down: new Set<string>(), before: new Set<string>(), forward: 0, context: ['foot'] };
const camera = { yaw: 0, pitch: 0, mode: 'follow', shake: () => {} };
const input = {
  device: 'keyboard', look: { x: 0, y: 0 },
  get context(): string {
    return keys.context.at(-1)!;
  },
  down: (a: string) => keys.down.has(a), pressed: (a: string) => keys.down.has(a) && !keys.before.has(a), released: (a: string) => !keys.down.has(a) && keys.before.has(a),
  axis: (a: string) => (a === 'move-y' ? keys.forward : 0), push: (c: string) => {
    keys.context.push(c);
    return () => void keys.context.splice(keys.context.lastIndexOf(c), 1);
  },
  inject: () => {}, bindings: () => [], onLetter: () => () => {},
};

let kernel: Kernel;

function run(seconds: number): void {
  for (let t = 0; t < seconds; t += DT) {
    kernel.step(DT);
    keys.before = new Set(keys.down);
  }
}

beforeAll(async () => {
  const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const manifest: ModuleManifest = { id: 'input', layer: 'engine', title: { tr: 'Tuşlar', en: 'Keys' }, summary: 'Test keys.', provides: ['input', 'camera'] };
  sources.push({ manifest, load: () => Promise.resolve({ default: { init(ctx) {
    ctx.services.provide('input', input as never);
    ctx.services.provide('camera', camera as never);
  } } }) });
  kernel = new Kernel(sources, { params: new URLSearchParams(), logLevel: 'error' });
  await kernel.boot();
  for (const id of USED) expect(kernel.reports.get(id)?.state, `${id}: ${kernel.reports.get(id)?.reason ?? ''}`).not.toBe('failed');
  const physics = kernel.context.services.get('physics');
  // Land up to the quay at z = 11.2, a pontoon 1.1 m lower behind it.
  physics.addStatic([{ shape: 'box', center: [14, -1, -8.8], halfExtents: [45, 1, 20] }, { shape: 'box', center: [14, -2.1, 31.2], halfExtents: [45, 1, 20] }], { position: [0, 0, 0], yaw: 0 });
  furnish(physics, kernel.context.services.get('spots'));
}, 30000);

afterAll(() => {
  vi.stubGlobal('cancelAnimationFrame', () => {});
  kernel.dispose();
  vi.unstubAllGlobals();
});

describe('sitting down and getting up', () => {
  const seats = PIECES.flatMap(({ id, at, spots }) => spots.map((spot, n) => ({ id: `${id} ${n}`, kind: spot.kind, yaw: spot.yaw, x: at[0] + spot.position[0], y: at[1] + spot.position[1], z: at[2] + spot.position[2] }))).filter((s) => s.kind !== 'bin');

  for (const wanted of seats) {
    it(wanted.id, async () => {
      const { services } = kernel.context, player = services.get('player');
      // From the front and a little to the side; behind the quay there is only water.
      const front = wanted.id.startsWith('quay') ? -0.8 : 0.9;
      await player.respawn([wanted.x + 0.75, 0, wanted.z - Math.cos(wanted.yaw) * front]);
      camera.yaw = Math.atan2(player.position.x - wanted.x, player.position.z - wanted.z);
      run(0.6);
      expect(services.get('interaction').current?.id).toMatch(/^seat/);
      keys.down.add('interact');
      run(0.1);
      keys.down.clear();
      run(3.5);
      expect(player.mode).toBe('activity');
      // On a bench the nearer place may have won.
      const spots = services.get('spots'), seat = seats.find((s) => spots.near(s.x, s.z, 0.05).some((spot) => !spots.isFree(spot)))!;
      expect(seat.id.split(' ')[0]).toBe(wanted.id.split(' ')[0]);
      expect(Math.hypot(player.position.x - seat.x, player.position.z - seat.z)).toBeLessThan(0.45);
      if (seat.kind === 'seat') expect(player.position.y).toBeCloseTo(seat.y - 0.45, 1);
      expect(Math.cos(player.yaw - seat.yaw)).toBeGreaterThan(0.98);

      const { x, z } = player.position;
      // Straight ahead, where the table, the railing or the water is.
      camera.yaw = seat.yaw;
      keys.forward = 1;
      run(0.5);
      keys.forward = 0;
      run(0.3);
      expect(player.mode).toBe('foot');
      expect(player.position.y).toBeGreaterThan(-0.05);
      expect(Math.hypot(player.position.x - x, player.position.z - z)).toBeGreaterThan(0.35);
      expect(spots.near(seat.x, seat.z, 0.05).every((s) => spots.isFree(s))).toBe(true);
    });
  }
});
