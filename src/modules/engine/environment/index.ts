import type { GameModule } from '@contracts';
import { EnvironmentSystem } from './environment-system.ts';

let system: EnvironmentSystem;
let clouds: Promise<void>;

export default {
  async init(ctx) {
    system = new EnvironmentSystem(ctx, ctx.services.get('render'));
    ctx.services.provide('environment', system);
    clouds = system.load();
    // `start` reports a failure.
    clouds.catch(() => undefined);
  },
  async start() {
    await clouds;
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
