import type { GameModule } from '@contracts';
import { ModelSystem } from './model-system.ts';

let models: ModelSystem;

export default {
  runsWhilePaused: true,

  init(ctx) {
    models = new ModelSystem(() => ctx.services.tryGet('lights'), () => ctx.services.tryGet('jobs'));
    ctx.services.provide('models', models);
    ctx.debug.value('Models', 'geometries (idle)', () => `${models.stats.assets} (${models.stats.idle})`);
    ctx.debug.value('Models', 'memory', () => `${models.stats.megabytes.toFixed(1)} MB`);
    ctx.debug.value('Models', 'instances / sets', () => `${models.stats.instances} / ${models.stats.sets}`);
  },

  lateUpdate() {
    models.update();
  },

  dispose() {
    models.dispose();
  },
} satisfies GameModule;
