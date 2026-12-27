import '@contracts/ext/landmarks.ts';
import type { GameModule, Unsubscribe } from '@contracts';
import { collectSites } from './catalogue.ts';
import { clearFarBoxes } from './clear-far.ts';
import { Floors } from './floor/floors.ts';
import { LandmarkSystem } from './landmark-system.ts';

let system: LandmarkSystem;
let off: Unsubscribe[] = [];

export default {
  runsWhilePaused: true,
  init(ctx) {
    const { services, events, debug } = ctx, log = ctx.log('landmarks');
    const world = services.get('world'), render = services.get('render');
    const toLocal = world.toLocal.bind(world), districts = [...world.districts.values()];
    const sites = collectSites(districts, toLocal, (problem) => log.error(problem));
    // Before the buildings module draws the coarse city: `order` in the manifest is lower.
    const cleared = clearFarBoxes(world.far.buildings, districts, toLocal);
    log.info(`${sites.length} landmarks in ${districts.length} districts, ${cleared} boxes of the far city removed`);
    const floors = new Floors((id, { x, z, columns, rows }) => events.emit('landmarks:floor', { id, x0: x, z0: z, x1: x + columns, z1: z + rows }));
    services.provide('floors', floors);
    system = new LandmarkSystem({
      ctx, render, jobs: services.get('jobs'), models: services.get('models'), physics: services.tryGet('physics'), spots: () => services.tryGet('spots'),
    }, world, sites, floors);
    off = [
      world.addFloor(floors),
      world.onArrival((x, z) => system.arrive(x, z)),
      world.addLayer({ id: 'landmarks', levels: ['near'], order: 30, required: true, build: (view) => system.buildTile(view) }),
      events.on('world:tile', ({ key, level }) => system.tileChanged(key, level)),
      events.on('render:quality', ({ quality }) => (system.level = quality.level)),
      debug.value('Landmarks', 'LOD 0 / LOD 1', () => system.stats.models.join(' / ')),
      debug.value('Landmarks', 'silhouettes built / all', () => `${system.stats.silhouettes} / ${sites.length}`),
      debug.value('Landmarks', 'skyline triangles, draw calls', () => `${system.stats.triangles}, ${system.stats.drawCalls}`),
      debug.value('Landmarks', 'threads', () => system.stats.threads),
      debug.value('Landmarks', 'floors, memory', () => `${floors.patches.size}, ${(floors.bytes / 1024).toFixed(0)} KB`),
      debug.value('Landmarks', 'broken', () => system.stats.broken.join(', ') || 'none'),
    ];
  },

  update(dt) {
    system.update(dt);
  },

  dispose() {
    for (const fn of off) fn();
    system.dispose();
  },
} satisfies GameModule;
