import type { GameModule } from '@contracts';
import { RenderSystem } from './render-system.ts';

let system: RenderSystem;

export default {
  runsWhilePaused: true,
  async init(ctx) {
    system = await RenderSystem.create(ctx);
    ctx.services.provide('render', system);
  },
  start(ctx) {
    if (!ctx.services.tryGet('environment')) system.addDefaultLight();
  },
  render(dt) {
    system.render(dt);
  },
  dispose() {
    system.dispose();
  },
} satisfies GameModule;
