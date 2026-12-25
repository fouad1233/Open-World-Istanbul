import type { GameContext, GameModule, Point3, Unsubscribe } from '@contracts';
import '@contracts/ext/combat.ts';
import '@contracts/ext/npcs.ts';
import { Wanted } from './system.ts';

/** Weapons nobody goes to prison for. */
const JOKES = new Set(['tomato', 'shoe', 'firecracker']);

let wanted: Wanted | null = null;
let off: Unsubscribe[] = [];

export default {
  init(ctx: GameContext) {
    wanted = new Wanted(ctx);
    ctx.services.provide('wanted', wanted);
  },

  start(ctx: GameContext) {
    const w = wanted!, { events, debug } = ctx, point = ([x, y, z]: readonly [number, number, number]): Point3 => ({ x, y, z });
    off = [
      events.on('vehicle:stolen', ({ vehicle }) => w.crime('theft', vehicle.position, vehicle)),
      events.on('vehicle:crash', ({ vehicle, other, impulse }) => w.crashed(vehicle, other, impulse)),
      // What `combat` does arrives through its own events; here only bumpers count.
      events.on('entity:damaged', ({ entity, info }) => {
        if (info.type === 'collision' && info.source?.kind === 'player' && entity.kind === 'npc' && info.amount > 3) w.crime(entity.tags.has('police') ? 'police-attack' : 'assault', entity.position, entity);
      }),
      events.on('entity:died', ({ entity, info }) => {
        if (info.type === 'collision' && info.source?.kind === 'player' && entity.kind === 'npc') w.crime('murder', entity.position, entity);
      }),
      events.on('combat:hit', ({ entity, by, weapon, killed }) => {
        if (by?.kind !== 'player' || entity.kind === 'player') return;
        const police = entity.tags.has('police');
        if (entity.kind === 'vehicle') return void (police && !JOKES.has(weapon) && w.crime('police-attack', entity.position, entity));
        if (entity.kind !== 'npc') return;
        if (killed) w.crime('murder', entity.position, entity);
        if (police) w.crime(JOKES.has(weapon) ? 'assault' : 'police-attack', entity.position, entity);
        else if (!killed && !JOKES.has(weapon) && !entity.tags.has('gang')) w.crime('assault', entity.position, entity);
      }),
      events.on('combat:shot', ({ who, weapon, from }) => {
        if (who.kind === 'player' && weapon.kind !== 'melee' && !JOKES.has(weapon.id)) w.crime('weapon', point(from));
      }),
      events.on('combat:explosion', ({ at, cause }) => {
        if (cause?.kind === 'player') w.crime('explosion', point(at));
      }),
      events.on('npc:called-police', ({ npc, about, at }) => w.phoned(about, at, npc)),
      events.on('player:died', () => w.set(0)),
      events.on('economy:changed', ({ reason, delta }) => {
        if (delta < 0 && reason.includes('respray')) w.resprayed();
      }),
      debug.value('Police', 'state', () => w.stats),
      debug.value('Police', 'patrols', () => w.patrols.count),
      debug.action('Police', 'one star more', () => w.set(Math.min(5, w.level + 1))),
      debug.action('Police', 'clean record', () => w.set(0)),
      debug.action('Police', 'they lose sight', () => void (w.file.unseen = 99)),
      debug.toggle('Police', 'immune', { get: () => w.immune, set: (on) => (w.immune = on) }),
    ];
  },

  update(dt: number) {
    wanted?.update(dt);
  },

  dispose() {
    for (const undo of off) undo();
    off = [];
    wanted?.dispose();
    wanted = null;
  },
} satisfies GameModule;
