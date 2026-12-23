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
  start(ctx) {
    // Nobody waits for the effects: the sheet comes from a worker, the pipelines follow once the scene is complete.
    system.prepare().catch((error: unknown) => ctx.log('vfx').error('effects stay invisible', error));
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
