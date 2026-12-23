import type { GameModule } from '@contracts';
import { DevPose } from './dev/pose.ts';
import { Interiors } from './interiors.ts';

let interiors: Interiors | null = null, pose: DevPose | null = null;

export default {
  init(ctx) {
    interiors = new Interiors(ctx);
    ctx.services.provide('interiors', interiors);
    if (ctx.params.has('interior') || ctx.params.has('room')) ctx.events.once('kernel:ready', () => (pose = new DevPose(ctx, interiors!)));
  },
  start: () => interiors!.start(),
  update: (dt) => interiors!.update(dt),
  lateUpdate() {
    pose?.lateUpdate();
    interiors!.lateUpdate();
  },
  dispose() {
    interiors?.dispose();
    interiors = pose = null;
  },
} satisfies GameModule;
