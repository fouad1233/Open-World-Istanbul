import RAPIER from '@dimforge/rapier3d-compat';
import type { GameContext, GameModule } from '@contracts';
import { DebugOverlay } from './debug-overlay.ts';
import { PhysicsSystem } from './physics-system.ts';

let ctx: GameContext;
let physics: PhysicsSystem;
let overlay: DebugOverlay | null = null;

export default {
  runsWhilePaused: true,

  async init(context) {
    ctx = context;
    await RAPIER.init();
    physics = new PhysicsSystem(ctx.log('physics'));
    ctx.services.provide('physics', physics);

    const { debug } = ctx;
    debug.value('Physics', 'step', () => `${physics.stepMs.toFixed(2)} ms`);
    debug.value('Physics', 'bodies / awake', () => {
      let awake = 0;
      physics.world.forEachActiveRigidBody(() => awake++);
      return `${physics.bodyCount} / ${awake}`;
    });
    debug.value('Physics', 'colliders', () => physics.world.colliders.len());
    debug.value('Physics', 'rescued', () => physics.rescued);
  },

  start() {
    const render = ctx.services.tryGet('render');
    if (!render) return;
    const wire = (overlay = new DebugOverlay(render.scene, render.camera, physics.world, (c) => physics.layerOf(c)));
    wire.enabled = ctx.params.has('physics-debug');
    ctx.debug.toggle('Physics', 'wireframe', { get: () => wire.enabled, set: (on) => (wire.enabled = on) });
    ctx.debug.value('Physics', 'wireframe lines', () => wire.lines);
  },

  physicsStep(dt) {
    physics.step(dt, ctx.services.tryGet('world'));
  },

  update() {
    // No steps while paused, but the map still streams and menus still ask what is where.
    if (ctx.time.paused) physics.refresh();
  },

  lateUpdate() {
    overlay?.update();
  },

  dispose() {
    overlay?.dispose();
    overlay = null;
    physics.dispose();
  },
} satisfies GameModule;
