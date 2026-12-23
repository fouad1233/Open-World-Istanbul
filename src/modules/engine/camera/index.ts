import type { CameraMode, GameContext, GameModule, Unsubscribe } from '@contracts';
import { CameraSystem } from './camera-system.ts';

let ctx: GameContext;
let camera: CameraSystem;
const off: Unsubscribe[] = [];

export default {
  init(context) {
    ctx = context;
    camera = new CameraSystem(ctx, ctx.services.get('render'));
    ctx.services.provide('camera', camera);
    const { events, debug } = ctx, mine = (): unknown => ctx.services.tryGet('player')?.vehicle ?? null;
    off.push(
      events.on('settings:changed', ({ key }) => {
        if (key === 'fov') camera.settingsChanged();
      }),
      events.on('vehicle:crash', ({ vehicle, impulse }) => {
        if (vehicle === mine()) camera.shake(Math.min(1, impulse / Math.max(200, vehicle.def.physics.mass) / 9), 0.45);
      }),
      events.on('player:damaged', ({ info }) => camera.shake(Math.min(0.9, 0.2 + info.amount / 80), 0.35)),
      events.on('player:landed', ({ speed }) => {
        if (speed > 7) camera.shake(Math.min(0.8, speed / 24), 0.3);
      }),
      events.on('player:respawned', () => camera.release()),
      debug.value('Camera', 'mode', () => camera.mode),
      debug.value('Camera', 'free length', () => `${camera.reach.toFixed(2)} m`),
      debug.toggle('Camera', 'fly', { get: () => camera.mode === 'free', set: (on) => (on ? (camera.mode = 'free') : camera.release()) }),
      debug.action('Camera', 'shake', () => camera.shake(0.8)),
    );
    const wish = ctx.params.get('camera');
    if (wish) camera.mode = wish as CameraMode;
  },

  lateUpdate(dt) {
    camera.update(dt);
  },

  dispose() {
    for (const f of off.splice(0)) f();
    camera.dispose();
  },
} satisfies GameModule;
