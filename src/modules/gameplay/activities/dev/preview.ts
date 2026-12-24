/**
 * Activities without a city: `/src/modules/gameplay/activities/dev/index.html?activity=tavla`. Everything drawn on the picture is
 * there, the world is not. Real ui, input and dialogs; the player is a stand-in.
 */
import type { GameModule, ModuleManifest, PlayerMode } from '@contracts';
import { Kernel, type ModuleSource } from '@core';

const USED = ['ui', 'input', 'interaction', 'activities', 'economy', 'audio', 'inventory'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');

const standIn: GameModule = {
  init(ctx) {
    let end: (() => void) | null = null, mode: PlayerMode = 'foot';
    const send = ctx.events.emit.bind(ctx.events);
    const turn = (next: PlayerMode): void => {
      const previous = mode;
      mode = next;
      if (next !== previous) send('player:mode', { mode, previous });
    };
    const player = {
      id: 1, kind: 'player', alive: true, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, health: 100, maxHealth: 100, stamina: 1, hunger: 0, vehicle: null, tags: new Set(),
      character: { play: () => {}, hold: () => {} }, heal: () => {}, lock: () => () => {},
      get mode() {
        return mode;
      },
      beginActivity: () => {
        end?.();
        turn('activity');
        const release = ctx.services.tryGet('input')?.push('activity');
        const mine = (): void => {
          if (end !== mine) return;
          end = null;
          release?.();
          turn('foot');
        };
        end = mine;
        return { end: mine };
      },
    };
    const provide = ctx.services.provide.bind(ctx.services) as (name: string, service: unknown) => void;
    provide('player', player);
    provide('camera', { mode: 'follow', yaw: 0, pitch: 0 });
  },
};

const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
sources.push({ manifest: { id: 'stand-in', layer: 'engine', title: { tr: 'Dublör', en: 'Stand-in' }, summary: 'Player and camera without a world.', provides: ['player', 'camera'] }, load: () => Promise.resolve({ default: standIn }) });
const kernel = new Kernel(sources, { params: new URLSearchParams(location.search) });
await kernel.boot();
kernel.context.services.tryGet('economy')?.earn(5000, 'cheat:money');
Object.assign(window, { owi: kernel, __shot: { done: { failed: [...kernel.reports.values()].filter((r) => r.state !== 'running') } } });
kernel.run();
