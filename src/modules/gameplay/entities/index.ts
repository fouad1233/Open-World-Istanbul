import type { EntityKind, GameModule } from '@contracts';
import { EntityRegistry } from './entity-registry.ts';

const KINDS: readonly EntityKind[] = ['player', 'npc', 'animal', 'vehicle', 'train', 'prop'];

let registry: EntityRegistry;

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

  // Before the forces of a step, and after the last step of a frame.
  fixedUpdate() {
    registry.refresh();
  },
  update() {
    registry.refresh();
  },

  dispose() {
    registry.clear();
  },
} satisfies GameModule;
