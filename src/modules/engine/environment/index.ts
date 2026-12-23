import type { GameModule } from '@contracts';
import { EnvironmentSystem } from './environment-system.ts';

let system: EnvironmentSystem;

export default {
  async init(ctx) {
    system = new EnvironmentSystem(ctx, ctx.services.get('render'));
    ctx.services.provide('environment', system);
  },
  async start() {
    await system.load();
  },
  update(dt) {
    system.update(dt);
  },
  lateUpdate(dt) {
    system.paint(dt);
  },
  dispose() {
    system.dispose();
  },
} satisfies GameModule;
