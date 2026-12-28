import type { GameContext, GameModule, RailLineDef, Unsubscribe } from '@contracts';
import '@contracts/ext/economy.ts';
import { Fleet } from './fleet.ts';
import { Crowd } from './ride/crowd.ts';
import { DoorPrompt } from './ride/prompt.ts';
import { Journey } from './ride/journey.ts';
import { near2 } from './scenery/stations.ts';
import { Surroundings } from './scenery/surroundings.ts';
import { Transit } from './transit.ts';

const defs = import.meta.glob<RailLineDef>('/src/content/rail/*.json', { eager: true, import: 'default' });
/** Metres within which people are drawn in trains and on platforms. */
const PEOPLE = 85;

let ctx: GameContext;
let fleet: Fleet, around: Surroundings, journey: Journey, prompt: DoorPrompt;
let crowd: Crowd | null = null;
let offs: Unsubscribe[] = [];
let wait = 0, cost = 0;

/** Share of the usual crowd: full in the rush hours, nearly empty at night. */
const busy = (hour: number): number => (hour < 5.5 ? 0.15 : hour < 7 ? 0.6 : hour < 10 ? 1.2 : hour < 16 ? 0.8 : hour < 20 ? 1.3 : 0.6);

/** For tests and pictures. */
export const fleetOf = (): Fleet => fleet;
export const journeyOf = (): Journey => journey;

export default {
  init(context) {
    ctx = context;
    const { services, events, debug } = ctx;
    const transit = new Transit();
    services.provide('transit', transit);
    fleet = new Fleet(ctx, Object.values(defs));
    transit.register(fleet);
    around = new Surroundings(ctx, fleet.platforms);
    journey = new Journey(ctx, fleet, around);
    prompt = new DoorPrompt(ctx);
    services.get('vehicles').registerController('rail', (v) => fleet.control(v));
    offs = [
      events.on('vehicle:entered', ({ vehicle, who, seat }) => {
        if (who.kind === 'player' && vehicle.def.kind === 'rail' && vehicle.def.seats.find((s) => s.id === seat)?.role === 'driver') queueMicrotask(() => fleet.take(vehicle));
      }),
      events.on('vehicle:left', ({ vehicle, who }) => {
        if (who.kind === 'player') fleet.give(vehicle);
      }),
      debug.action('Trains', 'next train to the nearest platform', () => {
        const at = services.tryGet('player')?.position;
        if (at) ctx.log('trains').info(fleet.hurry(at));
      }),
      debug.value('Trains', 'running / near', () => `${fleet.lines.reduce((n, l) => n + l.runs.length, 0)} / ${fleet.trains.size}`),
      debug.value('Trains', 'people, pieces of scenery', () => `${crowd?.count ?? 0}, ${around.count}`),
      debug.value('Trains', 'ms per frame', () => cost.toFixed(2)),
      debug.value('Trains', 'player', () => (journey.inside ? `${journey.inside.line.id} ${(journey.inside.run.v * 3.6).toFixed(0)} km/h, ${journey.inside.run.late.toFixed(0)} s late` : (journey.station?.id ?? 'on foot'))),
    ];
  },

  start() {
    const people = ctx.services.tryGet('characters');
    if (people?.archetypes.size) crowd = new Crowd(people);
    fleet.gates.taken = (t, car, place) => crowd?.has(t, car, place) ?? false;
  },

  fixedUpdate(dt) {
    const t = performance.now();
    fleet.fixedUpdate(dt);
    cost += (performance.now() - t) * 0.05;
  },

  update(dt) {
    const t = performance.now(), { services } = ctx, player = services.tryGet('player'), at = player?.position ?? services.tryGet('render')?.camera.position;
    if (player) {
      journey.update(dt, player);
      prompt.update(dt, player);
    }
    if (at && (wait -= dt) <= 0) {
      wait = 0.25;
      fleet.gather(at);
      around.update(at, journey.below);
      if (player) journey.doors(player);
      const near = [...fleet.trains.values()].filter((x) => near2(at, x.vehicle.position.x, x.vehicle.position.z) < (PEOPLE + x.vehicle.def.dimensions.length / 2) ** 2).slice(0, 3);
      const stops = fleet.platforms.filter((p) => near2(at, p.position[0], p.position[2]) < PEOPLE ** 2 && p.under === (journey.below !== null) && p.line.info.kind !== 'cable-car').slice(0, 4);
      crowd?.choose(near, stops, busy(services.tryGet('environment')?.timeOfDay ?? 12));
    }
    fleet.shove();
    fleet.draw();
    crowd?.update(dt, fleet.cab?.train ?? null);
    cost += (performance.now() - t - cost) * 0.05;
  },

  dispose() {
    for (const off of offs) off();
    crowd?.dispose();
    prompt.dispose();
    journey.dispose();
    around.dispose();
    fleet.dispose();
  },
} satisfies GameModule;
