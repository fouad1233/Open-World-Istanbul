import type { EnvironmentService, GameModule } from '@contracts';
import { LightSystem } from './light-system.ts';

let system: LightSystem;
let environment: EnvironmentService | undefined;

export default {
  init(ctx) {
    environment = ctx.services.tryGet('environment');
    const render = ctx.services.get('render');
    system = new LightSystem(render, environment);
    ctx.services.provide('lights', system);
    ctx.events.on('render:quality', ({ quality }) => (system.maxLights = quality.maxLights));
    ctx.debug.value('Lights', 'real / registered', () => `${system.active} / ${system.count}`);
  },
  lateUpdate(dt) {
    system.update(dt, environment?.night ?? 0);
  },
  dispose() {
    system.dispose();
  },
} satisfies GameModule;
