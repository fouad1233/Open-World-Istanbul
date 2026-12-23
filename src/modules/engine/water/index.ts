import type { GameModule } from '@contracts';
import { WaterSystem } from './water-system.ts';

let water: WaterSystem;
let map: Promise<void>;

export default {
  runsWhilePaused: true,
  async init(ctx) {
    water = await WaterSystem.create(ctx, ctx.services.get('render'));
    ctx.services.provide('water', water);
    water.addLayers();
    map = water.loadWorld().catch((error: unknown) => ctx.log('water').warn('no sea map, open water everywhere:', error));
    const at = (): readonly [number, number] => [ctx.services.get('render').camera.position.x, ctx.services.get('render').camera.position.z];
    ctx.debug.value('Water', 'wave height here, m', () => water.waveHeightAt(...at()).toFixed(2));
    ctx.debug.value('Water', 'wake segments', () => water.stats.wakes);
    ctx.debug.slider('Water', 'wind, m/s (0 = weather)', {
      min: 0, max: 24, step: 0.5,
      get: () => (water.windOverride ? Math.hypot(water.windOverride.x, water.windOverride.z) : 0),
      set: (v) => (water.windOverride = v > 0 ? { x: v * 0.5, z: -v * 0.866 } : null),
    });
  },
  async start() {
    await map;
  },
  update(dt) {
    water.update(dt);
  },
  lateUpdate() {
    water.follow();
  },
  dispose() {
    water.dispose();
  },
} satisfies GameModule;
