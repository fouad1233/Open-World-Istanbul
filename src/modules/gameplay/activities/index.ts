import './screen.css';
import type { GameContext, GameModule, Unsubscribe } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { Runner } from './runner.ts';
import { PageScreen } from './screen.ts';
import { Sites } from './sites.ts';
import { registerSounds } from './sounds.ts';

/** `src/content/activities/<id>/index.ts`, default export. Loaded after the start of the game. */
const packs = import.meta.glob<ActivityDef>('/src/content/activities/*/index.ts', { import: 'default' });

let ctx: GameContext;
let runner: Runner;
let sites: Sites | null = null;
let offs: Unsubscribe[] = [];

export default {
  init(context) {
    ctx = context;
    runner = new Runner(ctx, (c, def, keys) => new PageScreen(c, def, keys));
    ctx.services.provide('activities', runner);
    sites = new Sites(ctx, runner);
    offs = [
      ctx.events.on('player:mode', ({ mode }) => runner.modeChanged(mode)),
      ctx.events.on('player:died', () => runner.stop()),
      ctx.events.on('save:loaded', () => runner.stop()),
      ctx.debug.value('activities', 'running', () => runner.active ?? '-'),
      ctx.debug.value('activities', 'places shown', () => sites?.shown ?? 0),
      ctx.debug.action('activities', 'stop', () => runner.stop()),
    ];
  },

  async start() {
    const { services, params } = ctx, log = ctx.log('activities'), audio = services.tryGet('audio');
    if (audio) registerSounds(audio);
    const defs = await Promise.all(Object.entries(packs).map(async ([path, load]) => {
      try {
        return await load();
      } catch (error) {
        log.error(`${path} could not be loaded`, error);
        return null;
      }
    }));
    for (const def of defs) if (def) runner.all.set(def.id, def);
    const section = services.tryGet('save')?.section('activities', { save: () => runner.save(), load: (d) => runner.load(d) });
    if (section) offs.push(section);
    for (const def of runner.all.values()) {
      sites?.add(def);
      const live = def.live?.(ctx, runner.memory(def.id));
      if (live) offs.push(live);
    }
    // `?activity=tavla` starts at once, for pictures and for work on one activity.
    const wanted = params.get('activity');
    if (wanted) void runner.start(wanted);
  },

  update(dt) {
    sites?.update(dt);
    runner.tick(dt);
  },
  lateUpdate: (dt) => runner.lateUpdate(dt),

  dispose() {
    runner.stop();
    sites?.dispose();
    for (const off of offs) off();
    sites = null;
    offs = [];
  },
} satisfies GameModule;
