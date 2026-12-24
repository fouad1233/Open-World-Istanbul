import { defineJob } from '@core/jobs/index.ts';
import { buildModel } from '@kit/model/index.ts';
import '@contracts/ext/missions.ts';

/** A stunt ramp of planks and scaffolding. Foot of the slope at the origin, rising towards -Z. */
export default defineJob<'missions/ramp'>(({ length, height, width }) => ({
  output: buildModel((b) => {
    const slope = Math.atan2(height, length), long = Math.hypot(length, height), planks = Math.round(long / 0.3);
    b.at({ rx: slope }, () => {
      for (let i = 0; i < planks; i++) {
        const warn = i >= planks - 3;
        b.mat('wood-weathered', warn ? (i % 2 ? '#e8e2d4' : '#c8382c') : i % 3 ? '#b98a56' : '#a67a4a').box(width, 0.07, 0.27, { y: -0.07, z: -(i + 0.5) * (long / planks) });
      }
      for (const x of [-1, 1]) b.mat('wood-weathered', '#8a6238').box(0.12, 0.16, long, { x: x * (width / 2 - 0.3), y: -0.23, z: -long / 2 });
    });
    b.mat('steel', '#8f979c');
    for (const part of [0.35, 0.65, 0.97]) {
      const tall = height * part - 0.22;
      if (tall < 0.15) continue;
      for (const x of [-1, 1]) b.cylinder(0.035, tall, { x: x * (width / 2 - 0.3), z: -length * part, segments: 8 });
      b.box(width - 0.6, 0.05, 0.05, { y: tall * 0.45, z: -length * part });
    }
  }, { lod: 0 }),
}));
