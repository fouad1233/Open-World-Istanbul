import type { EntityKind, GameModule } from '@contracts';
import { EntityRegistry } from './entity-registry.ts';

const KINDS: readonly EntityKind[] = ['player', 'npc', 'animal', 'vehicle', 'train', 'prop'];

let registry: EntityRegistry;

let steps = 0;

export default {
  runsWhilePaused: true,

  init(ctx) {
    registry = new EntityRegistry();
    ctx.services.provide('entities', registry);
    for (const kind of KINDS) {
      ctx.debug.value('Entities', kind, () => {
        let n = 0;
        for (const e of registry.all()) if (e.kind === kind) n++;
        return n;
      });
    }
  },

  // The search looks 4 m further than asked. Nothing drives that far in three steps, so the grid may be that old.
  fixedUpdate() {
    if (++steps % 3 === 0) registry.refresh();
  },

  dispose() {
    registry.clear();
  },
} satisfies GameModule;
