import type { GameModule } from '@contracts';
import { globals } from '@kit/render/globals.ts';
import { addDefaultLight } from './default-light.ts';
import { leanLight } from './light-math.ts';
import { RenderSystem } from './render-system.ts';

let system: RenderSystem;

export default {
  runsWhilePaused: true,
  async init(ctx) {
    leanLight();
    system = await RenderSystem.create(ctx);
    ctx.services.provide('render', system);
  },
  async start(ctx) {
    const environment = ctx.services.tryGet('environment');
    system.followNight(() => environment?.night ?? globals.night.value);
    // `?bench=1000`: a synthetic city block with that many draw calls, for speed and picture tests.
    if (ctx.params.has('bench')) (await import('./bench.ts')).buildBench(system.scene, ctx);
    else if (!environment) addDefaultLight(system.scene);
  },
  render(dt) {
    system.render(dt);
  },
  dispose() {
    system.dispose();
  },
} satisfies GameModule;
