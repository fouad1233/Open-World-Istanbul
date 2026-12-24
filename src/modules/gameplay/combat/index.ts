import type { GameContext, GameModule, Unsubscribe, WeaponDef } from '@contracts';
import { Combat } from './system.ts';

const packs = import.meta.glob<WeaponDef[]>('/src/content/weapons/*.ts', { eager: true, import: 'default' });

let combat: Combat | null = null;
let off: Unsubscribe[] = [];

export default {
  init(ctx: GameContext) {
    combat = new Combat(ctx, Object.values(packs).flat());
    ctx.services.provide('combat', combat);
  },

  start(ctx: GameContext) {
    const c = combat!, { events, debug, services } = ctx;
    off = [
      events.on('vehicle:despawned', ({ vehicle }) => c.tyres.forget(vehicle)),
      events.on('player:mode', ({ mode }) => {
        // Whoever sits down with a tea has it in the hand by now.
        if (mode === 'activity') c.select(null);
        else if (mode !== 'foot') c.bodyBusy();
      }),
      debug.value('Combat', 'state', () => c.stats),
      debug.action('Combat', 'all weapons', () => {
        for (const def of c.weapons.values()) c.give(def.id, Math.max(10, def.magazine * 8));
      }),
      debug.action('Combat', 'quarrel in a back street', () => void c.gangs.begin()),
      debug.action('Combat', 'explosion 12 m ahead', () => {
        const { position: p, yaw } = services.get('player');
        c.explode({ x: p.x - Math.sin(yaw) * 12, y: p.y + 0.5, z: p.z - Math.cos(yaw) * 12 }, 8, 300);
      }),
    ];
    const save = services.tryGet('save')?.section('combat', { save: () => c.arsenal.save(), load: (data) => c.arsenal.load(data) });
    if (save) off.push(save);
  },

  fixedUpdate(dt: number) {
    combat?.fixedUpdate(dt);
  },

  update(dt: number) {
    combat?.update(dt);
  },

  dispose() {
    for (const undo of off) undo();
    off = [];
    combat?.dispose();
    combat = null;
  },
} satisfies GameModule;
