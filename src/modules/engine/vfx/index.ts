import type { GameModule } from '@contracts';
import { Ambience } from './ambient/ambience.ts';
import { VfxSystem } from './vfx-system.ts';

let system: VfxSystem;
let ambience: Ambience | undefined;

export default {
  init(ctx) {
    system = new VfxSystem(ctx, ctx.services.get('render'));
    ctx.services.provide('vfx', system);
    const world = ctx.services.tryGet('world');
    if (world) ambience = new Ambience(system, ctx, world);
  },
  async start(ctx) {
    await system.load();
    await system.precompile(ctx.services.get('render'));
  },
  update(dt) {
    ambience?.update(dt);
    system.update(dt);
  },
  dispose() {
    ambience?.dispose();
    system.dispose();
  },
} satisfies GameModule;
