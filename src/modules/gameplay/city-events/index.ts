import type { GameContext, GameModule, Unsubscribe } from '@contracts';
import '@contracts/ext/city-events.ts';
import { Director } from './director.ts';
import { findSite } from './site.ts';
import { Stage } from './stage.ts';
import type { CityEvent } from './types.ts';

const found = import.meta.glob<{ default: CityEvent }>('./events/*.ts', { eager: true });
const EVENTS = Object.values(found).map((m) => m.default);

let ctx: GameContext;
let director: Director | null = null;
let offs: Unsubscribe[] = [];
let forced: string | null = null;
let waited = 0;

export default {
  init(context) {
    ctx = context;
  },

  start() {
    const rng = ctx.rng('city-events');
    const desk = new Director(EVENTS, {
      situation() {
        const env = ctx.services.tryGet('environment'), p = ctx.services.tryGet('player')?.position;
        return {
          hour: env?.timeOfDay ?? 12, day: env?.day ?? 0, weather: env?.weather ?? 'clear', snow: env?.snow ?? 0,
          district: (p && ctx.services.get('world').districtAt(p.x, p.z)?.id) ?? '',
        };
      },
      blocked: () => !!ctx.services.tryGet('missions')?.active || !!ctx.services.tryGet('wanted')?.level || !!ctx.services.tryGet('interiors')?.current,
      open(event, force) {
        const site = findSite(ctx, event, force, () => rng.next());
        if (!site) return null;
        const stage = new Stage(ctx, site.at, site.yaw, rng.fork(event.id));
        try {
          event.play(stage);
        } catch (error) {
          ctx.log('city-events').warn(`${event.id} could not start`, error);
          stage.end();
          return null;
        }
        ctx.events.emit('city:scene', { id: event.id, at: site.at, state: 'start' });
        return {
          update: (dt) => stage.update(dt),
          end: () => { stage.end(); ctx.events.emit('city:scene', { id: event.id, at: site.at, state: 'end' }); },
          away: () => { const p = ctx.services.tryGet('player')?.position; return p ? Math.hypot(p.x - site.at[0], p.z - site.at[2]) : 0; },
        };
      },
    }, () => rng.next());
    director = desk;
    forced = ctx.params.get('event');
    offs = [
      ctx.debug.value('city-events', 'scene', () => desk.active ?? '-'),
      ...EVENTS.map((e) => ctx.debug.action('city-events', `start ${e.id}`, () => void desk.force(e.id))),
    ];
  },

  update(dt) {
    if (!director) return;
    // `?event=` waits until the streets around the player are there.
    if (forced && (waited += dt) > 0.5) {
      const p = ctx.services.tryGet('player')?.position ?? ctx.services.tryGet('render')?.camera.position;
      if (p && ctx.services.get('world').isReady(p.x, p.z, 40) && director.force(forced)) forced = null;
    }
    director.update(dt);
  },

  dispose() {
    director?.stop();
    director = null;
    for (const off of offs) off();
    offs = [];
  },
} satisfies GameModule;
