import type { CharacterArchetype, GameClock, GameModule } from '@contracts';
import { loadPersonLayers } from '@kit/person/index.ts';
import { Characters } from './service.ts';

const found = import.meta.glob<CharacterArchetype>('../../../content/characters/*/index.ts', { eager: true, import: 'default' });

let people: Characters;
let time: GameClock;

export default {
  // Menus and pauses keep showing everybody, standing still.
  runsWhilePaused: true,

  init(ctx) {
    time = ctx.time;
    people = new Characters(ctx, new Map(Object.values(found).map((a) => [a.id, a])));
    ctx.services.provide('characters', people);
    const { debug } = ctx, { tables, picture, shapes } = people;
    debug.value('People', 'all / seen / with shadow', () => `${people.people.size} / ${picture.seen} / ${picture.shaded}`);
    debug.value('People', 'own skeleton', () => [...people.people].filter((p) => p.live).length);
    debug.value('People', 'triangles, shadow', () => `${Math.round(picture.triangles / 1000)} K, ${Math.round(picture.shadowTriangles / 1000)} K per map`);
    debug.value('People', 'time', () => `${people.ms.toFixed(2)} ms`);
    debug.value('People', 'bodies', () => `${shapes.count}${shapes.lost ? `, no room for ${shapes.lost}` : ''}`);
    debug.value('People', 'tables', () => { const u = tables.used; return `${Math.round(u.vertices / 1000)} K vertices, ${u.pieces} pieces, ${u.rows} rows`; });
    debug.value('People', 'movements', () => `${people.motions.forgotten} made room, ${people.motions.lost} found none`);
  },

  start(ctx) {
    // Nobody waits for the pictures: until they are here people have plain faces and clothes.
    const jobs = ctx.services.get('jobs');
    void loadPersonLayers((url) => jobs.run('characters/layer', { url }, { priority: 42 })).catch((e: unknown) => ctx.log('characters').error('pictures of people', e));
  },

  lateUpdate: (dt) => people.update(time.paused ? 0 : dt, dt),

  dispose() {
    people.dispose();
  },
} satisfies GameModule;
